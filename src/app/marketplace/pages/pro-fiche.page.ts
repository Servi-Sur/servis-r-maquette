import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Comptes } from '../../socle/comptes.service';
import { COMMUNES, Commune } from '../../socle/referentiel/communes';
import { Icone } from '../../socle/ui/icone.component';
import { Retours } from '../../socle/ui/retours.service';
import { Metier, METIERS, Tarif } from '../modeles';
import { PHOTOS_MAX } from '../regles/moderation';
import { Profils } from '../services/profils.service';
import { Illustration } from '../ui/illustration.component';
import { PreferenceRelance } from '../ui/preference-relance.component';

interface Saisie {
  metiers: Metier[];
  commune: Commune;
  zones: Commune[];
  description: string;
  disponibilites: string;
  tarifs: Tarif[];
  photos: string[];
}

/** Édition de la fiche professionnelle (FP2) : métiers, zone, description, tarifs, disponibilités, 10 photos au plus. */
@Component({
  selector: 'app-pro-fiche',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, Icone, Illustration, PreferenceRelance],
  template: `
    <div class="pile">
      <div class="titre-page">
        <h1>Ma fiche</h1>
        <a class="btn btn-neutre" [routerLink]="['/professionnels', moi()?.id]"><app-icone nom="oeil" />Voir ma fiche publique</a>
      </div>
      <section class="carte pile-petite" aria-label="Relance sur WhatsApp">
        <app-preference-relance />
      </section>
      @if (s) {
        <form class="pile" (ngSubmit)="enregistrer()">
          <fieldset>
            <legend>Métiers</legend>
            <div class="cases">
              @for (m of metiers; track m.code) {
                <label class="case"><input type="checkbox" [checked]="s.metiers.includes(m.code)" (change)="basculer(s.metiers, m.code)" /> {{ m.libelle }}</label>
              }
            </div>
          </fieldset>
          <div class="grille grille-2">
            <div class="champ">
              <label for="commune">Commune principale</label>
              <select id="commune" name="commune" [(ngModel)]="s.commune">
                @for (c of communes; track c) { <option [value]="c">{{ c }}</option> }
              </select>
            </div>
            <div class="champ">
              <label for="dispo">Disponibilités</label>
              <input id="dispo" name="dispo" type="text" [(ngModel)]="s.disponibilites" />
            </div>
          </div>
          <details class="carte">
            <summary class="gras">Autres communes où j'interviens ({{ s.zones.length }})</summary>
            <div class="cases" style="margin-top:8px">
              @for (c of communes; track c) {
                @if (c !== s.commune) {
                  <label class="case"><input type="checkbox" [checked]="s.zones.includes(c)" (change)="basculer(s.zones, c)" /> {{ c }}</label>
                }
              }
            </div>
          </details>
          <div class="champ">
            <label for="desc">Description</label>
            <textarea id="desc" name="desc" [(ngModel)]="s.description" maxlength="600"></textarea>
          </div>
          <fieldset class="pile-petite">
            <legend>Tarifs indicatifs</legend>
            @for (t of s.tarifs; track $index; let i = $index) {
              <div class="tarif">
                <div class="champ"><label [for]="'tl' + i">Prestation</label><input [id]="'tl' + i" [name]="'tl' + i" type="text" [(ngModel)]="t.libelle" /></div>
                <div class="champ"><label [for]="'tm' + i">Montant</label><input [id]="'tm' + i" [name]="'tm' + i" type="number" min="0" [(ngModel)]="t.montant" /></div>
                <div class="champ"><label [for]="'td' + i">Devise</label>
                  <select [id]="'td' + i" [name]="'td' + i" [(ngModel)]="t.devise"><option value="CDF">FC</option><option value="USD">USD</option></select></div>
                <button type="button" class="btn btn-lien" (click)="s.tarifs.splice(i, 1)" [attr.aria-label]="'Retirer le tarif ' + (i + 1)"><app-icone nom="poubelle" /></button>
              </div>
            }
            <button type="button" class="btn btn-neutre" (click)="s.tarifs.push({ libelle: '', montant: 0, devise: 'CDF' })"><app-icone nom="plus" />Ajouter un tarif</button>
          </fieldset>
          <fieldset class="pile-petite">
            <legend>Photos de réalisations ({{ s.photos.length }} sur {{ max }})</legend>
            <p class="aide">Maquette : choisissez parmi les illustrations fournies.</p>
            @if (s.photos.length) {
              <ul class="liste-nue galerie">
                @for (p of s.photos; track p) {
                  <li class="photo"><app-illustration [photo]="p" />
                    <button type="button" class="btn btn-lien petit" (click)="retirerPhoto(p)">Retirer</button></li>
                }
              </ul>
            }
            <details>
              <summary class="btn btn-neutre">Ajouter des photos</summary>
              <ul class="liste-nue galerie" style="margin-top:8px">
                @for (p of bibliotheque(); track p) {
                  <li class="photo"><app-illustration [photo]="p" />
                    <button type="button" class="btn btn-neutre petit" (click)="ajouterPhoto(p)" [disabled]="s.photos.length >= max">Ajouter</button></li>
                }
              </ul>
              @if (s.photos.length >= max) { <p class="erreur">Vous avez atteint le maximum de {{ max }} photos.</p> }
            </details>
          </fieldset>
          @if (erreur()) { <p class="erreur" role="alert">{{ erreur() }}</p> }
          <button type="submit" class="btn btn-primaire">Enregistrer ma fiche</button>
        </form>
      }
    </div>
  `,
  styles: `.tarif { display: grid; grid-template-columns: 1fr 110px 90px 44px; gap: 8px; align-items: end; }
    @media (max-width: 520px) { .tarif { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 44px; } .tarif .champ:first-child { grid-column: 1 / -1; } }
    .galerie { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
    @media (min-width: 720px) { .galerie { grid-template-columns: repeat(5, 1fr); } }
    .photo { display: flex; flex-direction: column; gap: 4px; }
    summary { cursor: pointer; }`,
})
export class ProFichePage implements OnInit {
  private readonly profils = inject(Profils);
  private readonly comptes = inject(Comptes);
  private readonly retours = inject(Retours);
  protected readonly metiers = METIERS;
  protected readonly communes = COMMUNES;
  protected readonly max = PHOTOS_MAX;
  protected readonly erreur = signal('');
  protected readonly moi = this.comptes.courant;
  protected s: Saisie | null = null;
  private readonly version = signal(0);

  protected readonly bibliotheque = computed(() => {
    this.version();
    const id = this.moi()?.id ?? '';
    const metiers = this.s?.metiers.length ? this.s.metiers : (['electricien'] as Metier[]);
    return metiers.flatMap((m) => Array.from({ length: 6 }, (_, k) => `${m}~${k + 1}~${id}`)).filter((p) => !this.s?.photos.includes(p));
  });

  ngOnInit(): void {
    const v = this.profils.vue(this.moi()?.id ?? '');
    if (!v) return;
    const p = v.profil;
    this.s = {
      metiers: [...p.metiers], commune: p.commune, zones: [...p.zones], description: p.description,
      disponibilites: p.disponibilites, tarifs: p.tarifs.map((t) => ({ ...t })), photos: [...p.photos],
    };
  }

  protected basculer<T>(liste: T[], valeur: T): void {
    const i = liste.indexOf(valeur);
    if (i >= 0) liste.splice(i, 1);
    else liste.push(valeur);
    this.version.update((n) => n + 1);
  }

  protected ajouterPhoto(p: string): void {
    if (!this.s || this.s.photos.length >= PHOTOS_MAX) return;
    this.s.photos.push(p);
    this.version.update((n) => n + 1);
  }

  protected retirerPhoto(p: string): void {
    if (!this.s) return;
    this.s.photos = this.s.photos.filter((x) => x !== p);
    this.version.update((n) => n + 1);
  }

  protected enregistrer(): void {
    const id = this.moi()?.id;
    if (!this.s || !id) return;
    const tarifs = this.s.tarifs.filter((t) => t.libelle.trim()).map((t) => ({ ...t, montant: Number(t.montant) || 0 }));
    const err = this.profils.modifierFiche(id, { ...this.s, zones: this.s.zones.filter((z) => z !== this.s!.commune), tarifs });
    this.erreur.set(err ?? '');
    if (!err) this.retours.afficher('Fiche enregistrée.');
  }
}
