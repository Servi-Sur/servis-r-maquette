import { ChangeDetectionStrategy, Component, ElementRef, inject, input, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Brouillons } from '../../socle/brouillons.service';
import { Hauteur } from '../../socle/ui/hauteur.directive';
import { Icone } from '../../socle/ui/icone.component';
import { Retours } from '../../socle/ui/retours.service';
import { PhotoJointe } from '../modeles';
import { PHOTOS_EXEMPLE, PHOTOS_MAX_PAR_MESSAGE, TEXTE_MAX, verifierFichier } from '../regles/messagerie';
import { ResultatEnvoi } from '../services/messagerie.service';
import { compresserPhoto } from './compression';
import { Photo } from './photo.component';

interface Brouillon {
  texte: string;
  photos: PhotoJointe[];
  /** Clé d'idempotence du message en cours : un double appui ou un renvoi n'en crée qu'un. */
  cle: string;
}

export type FonctionEnvoi = (texte: string, photos: PhotoJointe[], cle: string) => ResultatEnvoi;

const nouvelleCle = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/**
 * Zone de saisie d'un message : texte, photos (aperçu avant l'envoi, retrait possible, compression),
 * brouillon gardé sur le téléphone (il survit à une coupure, à un rechargement ou à la connexion).
 */
@Component({
  selector: 'app-saisie-message',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Hauteur, Icone, Photo],
  template: `
    <form class="saisie" appHauteur="--hauteur-saisie" (ngSubmit)="envoyer()" novalidate data-test="saisie-message">
      @if (b().photos.length) {
        <ul class="liste-nue apercus" aria-label="Photos à envoyer">
          @for (p of b().photos; track p.id; let i = $index) {
            <li>
              <app-photo [photo]="p" />
              <button type="button" class="btn btn-neutre retirer" (click)="retirer(i)" [attr.aria-label]="'Retirer la photo ' + (i + 1)" data-test="retirer-photo"><app-icone nom="fermer" [taille]="16" /></button>
            </li>
          }
        </ul>
      }
      @if (exemples()) {
        <div class="exemples" role="group" aria-label="Photos d'exemple de la démo">
          @for (e of photosExemple; track e.nom) {
            <button type="button" class="btn btn-neutre exemple" (click)="ajouterExemple(e.nom)" [attr.data-test]="'exemple-' + e.nom">
              <img [src]="'images/exemples/' + e.nom + '.svg'" alt="" width="64" height="48" />{{ e.libelle }}
            </button>
          }
        </div>
      }
      @if (erreur()) { <p class="erreur" role="alert" data-test="erreur-message">{{ erreur() }}</p> }
      <div class="ligne">
        <label for="texte-message" class="visuellement-cache">Votre message</label>
        <textarea #champ id="texte-message" name="texte" rows="2" [maxlength]="texteMax" [placeholder]="placeholder()"
          [ngModel]="b().texte" (ngModelChange)="majTexte($event)" (focus)="garderVisible()" data-test="texte-message"></textarea>
        <button type="submit" class="btn btn-primaire" [attr.aria-busy]="occupe()" data-test="envoyer-message"><app-icone nom="droite" /><span>Envoyer</span></button>
      </div>
      <div class="rangee outils">
        <label class="btn btn-neutre joindre" [attr.aria-disabled]="b().photos.length >= photosMax || null">
          <app-icone nom="photo" />Joindre une photo
          <input type="file" accept="image/*" multiple class="visuellement-cache" (change)="choisir($event)" [disabled]="b().photos.length >= photosMax" data-test="fichier-photo" />
        </label>
        <button type="button" class="btn btn-neutre" (click)="exemples.set(!exemples())" [attr.aria-expanded]="exemples()" data-test="photos-exemple">Photos d'exemple</button>
        <span class="aide">{{ photosMax }} photos au plus, réduites avant l'envoi.</span>
      </div>
    </form>
  `,
  styles: `
    .saisie { position: sticky; bottom: var(--hauteur-bas); background: #fff; border-top: 1px solid var(--bordure); padding: 8px 0 calc(8px + env(safe-area-inset-bottom)); display: grid; gap: 8px; z-index: 2; }
    .ligne { display: grid; grid-template-columns: 1fr auto; gap: 8px; align-items: end; }
    textarea { min-height: 48px; max-height: 40vh; }
    .apercus { display: flex; gap: 8px; flex-wrap: wrap; }
    .apercus li { position: relative; width: 96px; }
    .retirer { position: absolute; top: 2px; right: 2px; min-width: 44px; min-height: 44px; padding: 0; justify-content: center; background: #fffd; }
    .exemples { display: flex; flex-wrap: wrap; gap: 6px; }
    .exemple img { border-radius: 4px; }
    .outils { gap: 6px; align-items: center; }
    .joindre:focus-within { outline: 2px solid var(--vert); outline-offset: 2px; }
    @media (max-width: 480px) { .ligne .btn span { display: none; } }
    /* Écran très bas (téléphone à l'horizontale, zoom) : la saisie suit le fil au lieu de le couvrir. */
    @media (max-height: 480px) { .saisie { position: static; } }
  `,
})
export class SaisieMessage implements OnInit {
  private readonly brouillons = inject(Brouillons);
  private readonly retours = inject(Retours);
  /** Clé du brouillon : le message en cours n'est jamais perdu. */
  readonly cleBrouillon = input.required<string>();
  readonly envoi = input.required<FonctionEnvoi>();
  readonly placeholder = input('Écrivez votre message');
  protected readonly photosExemple = PHOTOS_EXEMPLE;
  protected readonly photosMax = PHOTOS_MAX_PAR_MESSAGE;
  protected readonly texteMax = TEXTE_MAX;
  protected readonly b = signal<Brouillon>({ texte: '', photos: [], cle: nouvelleCle() });
  protected readonly erreur = signal('');
  protected readonly exemples = signal(false);
  protected readonly occupe = signal(false);
  private readonly champ = viewChild<ElementRef<HTMLTextAreaElement>>('champ');

  ngOnInit(): void {
    const existant = this.brouillons.lire<Brouillon>(this.cleBrouillon());
    if (existant) this.b.set(existant);
  }

  protected majTexte(texte: string): void {
    this.maj({ ...this.b(), texte });
  }

  protected ajouterExemple(nom: string): void {
    if (this.b().photos.length >= PHOTOS_MAX_PAR_MESSAGE) {
      this.erreur.set(`${PHOTOS_MAX_PAR_MESSAGE} photos au maximum par message.`);
      return;
    }
    this.erreur.set('');
    this.maj({ ...this.b(), photos: [...this.b().photos, { id: `ph-${nouvelleCle()}`, source: 'exemple', nom }] });
  }

  protected async choisir(ev: Event): Promise<void> {
    const champ = ev.target as HTMLInputElement;
    const fichiers = Array.from(champ.files ?? []);
    champ.value = '';
    this.erreur.set('');
    this.occupe.set(true);
    try {
      for (const f of fichiers) {
        const err = verifierFichier(f, this.b().photos.length);
        if (err) {
          this.erreur.set(err);
          break;
        }
        const r = await compresserPhoto(f, `ph-${nouvelleCle()}`);
        if ('erreur' in r) {
          this.erreur.set(r.erreur);
          continue;
        }
        this.maj({ ...this.b(), photos: [...this.b().photos, r] });
      }
    } finally {
      this.occupe.set(false);
    }
  }

  protected retirer(i: number): void {
    this.maj({ ...this.b(), photos: this.b().photos.filter((_, k) => k !== i) });
  }

  protected envoyer(): void {
    if (this.occupe()) return;
    const { texte, photos, cle } = this.b();
    const r = this.envoi()(texte, photos, cle);
    if (!r.ok) {
      this.erreur.set(r.raison);
      return;
    }
    this.erreur.set('');
    this.exemples.set(false);
    this.brouillons.effacer(this.cleBrouillon());
    this.b.set({ texte: '', photos: [], cle: nouvelleCle() });
    if (r.reseau !== 'envoye') this.retours.afficher('Pas de réseau : le message est gardé et partira une seule fois au retour du réseau.', 'attente');
  }

  /** Clavier mobile : le champ reste visible au-dessus du clavier. */
  protected garderVisible(): void {
    setTimeout(() => this.champ()?.nativeElement.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 300);
  }

  private maj(b: Brouillon): void {
    this.b.set(b);
    if (b.texte || b.photos.length) this.brouillons.ecrire(this.cleBrouillon(), b);
    else this.brouillons.effacer(this.cleBrouillon());
  }
}
