import { ChangeDetectionStrategy, Component, computed, effect, inject, input, OnInit, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Brouillons } from '../../socle/brouillons.service';
import { Comptes } from '../../socle/comptes.service';
import { Horloge } from '../../socle/horloge.service';
import { COMMUNES } from '../../socle/referentiel/communes';
import { formatPosition, PositionGps, positionSimulee } from '../../socle/referentiel/plan';
import { Reseau } from '../../socle/reseau.service';
import { ajouterJours } from '../../socle/temps';
import { Icone } from '../../socle/ui/icone.component';
import { Retours } from '../../socle/ui/retours.service';
import { DateFrPipe } from '../../socle/ui/pipes';
import { libelleMetier, Metier, PhotoJointe } from '../modeles';
import { libellePhoto, photosDuClient } from '../regles/messagerie';
import { Messagerie } from '../services/messagerie.service';
import { Photo } from '../ui/photo.component';
import { Prestations, SaisieDemande } from '../services/prestations.service';
import { Profils } from '../services/profils.service';

interface Brouillon {
  saisie: SaisieDemande;
  /** Clé d'idempotence, fixée à la première saisie : un renvoi ne crée pas de doublon. */
  cle: string;
}

/** Envoi d'une demande de prestation (FP4). La saisie est conservée en cas de coupure (FA4). */
@Component({
  selector: 'app-demande',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, Icone, Photo, DateFrPipe],
  template: `
    <div class="conteneur conteneur-etroit pile">
      @if (vue(); as v) {
        <p class="fil"><a [routerLink]="['/professionnels', v.profil.compteId]">Retour à la fiche de {{ v.compte.nom }}</a></p>
        <h1>Demande à {{ v.compte.nom }}</h1>

        @if (enAttente()) {
          <div class="encart encart-ocre" role="status" data-test="attente-reseau">
            <p class="gras" style="margin:0"><app-icone nom="reseauCoupe" [taille]="18" /> Pas de réseau : demande en attente</p>
            <p class="petit" style="margin:0">Votre demande est gardée sur ce téléphone. Elle partira une seule fois, automatiquement, au retour du réseau. Vous pouvez quitter cette page.</p>
          </div>
        } @else if (!reseau.enLigne()) {
          <div class="encart encart-bleu" role="status">
            <p class="petit" style="margin:0"><app-icone nom="reseauCoupe" [taille]="16" /> Pas de réseau. Vous pouvez remplir le formulaire : rien ne sera perdu.</p>
          </div>
        }

        @if (verification()) {
          <section class="carte pile-petite" aria-labelledby="t-verif" data-test="verification-demande">
            <h2 id="t-verif" style="margin:0">Vérifiez votre demande avant de l'envoyer</h2>
            <dl class="details">
              <dt>Professionnel</dt><dd>{{ v.compte.nom }}</dd>
              <dt>Besoin</dt><dd>{{ b.saisie.besoin }}</dd>
              <dt>Date et heure</dt><dd>{{ b.saisie.datePrevue | dateFr: 'dateHeure' }}</dd>
              <dt>Lieu</dt><dd>{{ b.saisie.commune }}, {{ b.saisie.quartier }}{{ b.saisie.repere ? ', ' + b.saisie.repere : '' }}</dd>
              <dt>Photos</dt><dd>{{ b.saisie.photos?.length ? b.saisie.photos!.length + ' reprise(s) de la conversation' : 'Aucune' }}</dd>
            </dl>
            <p class="aide" style="margin:0">Si le professionnel accepte, il prend la demande et la date. L'accord sur le prix, c'est son devis, s'il en envoie un.</p>
            <div class="rangee">
              <button type="button" class="btn btn-primaire" (click)="confirmer()" data-test="confirmer-envoi">{{ enAttente() ? 'Demande en attente du réseau' : 'Confirmer l\'envoi' }}</button>
              <button type="button" class="btn" (click)="verification.set(false)">Modifier</button>
            </div>
          </section>
        }

        <form class="pile" (ngSubmit)="envoyer()" novalidate [hidden]="verification()">
          @if (v.profil.metiers.length > 1) {
            <div class="champ">
              <label for="metier">Métier</label>
              <select id="metier" name="metier" [(ngModel)]="b.saisie.metier" (ngModelChange)="garder()">
                @for (m of v.profil.metiers; track m) { <option [value]="m">{{ libelle(m) }}</option> }
              </select>
            </div>
          }
          <div class="champ">
            <label for="besoin">Votre besoin</label>
            <textarea id="besoin" name="besoin" [(ngModel)]="b.saisie.besoin" (ngModelChange)="garder()" placeholder="Exemple : deux prises ne marchent plus dans le salon"
              [attr.aria-invalid]="!!erreurs().besoin" aria-describedby="besoin-err"></textarea>
            @if (erreurs().besoin) { <span id="besoin-err" class="erreur">{{ erreurs().besoin }}</span> }
          </div>
          @if (photosConversation().length) {
            <fieldset class="pile-petite" data-test="photos-conversation">
              <legend>Photos de votre conversation avec {{ v.compte.nom }}</legend>
              <p class="aide" style="margin:0">Cochez celles à joindre à la demande.</p>
              <ul class="liste-nue photos-demande">
                @for (ph of photosConversation(); track ph.id) {
                  <li>
                    <label class="choix-photo">
                      <input type="checkbox" [checked]="photoChoisie(ph.id)" (change)="basculerPhoto(ph)" [attr.aria-label]="'Joindre ' + libellePhoto(ph)" />
                      <app-photo [photo]="ph" />
                    </label>
                  </li>
                }
              </ul>
            </fieldset>
          }
          <div class="champ">
            <label for="date">{{ photosConversation().length || conversation() ? 'Date et heure convenues' : 'Date et heure souhaitées' }}</label>
            <input id="date" name="date" type="datetime-local" [min]="horloge.maintenant()" [(ngModel)]="b.saisie.datePrevue" (ngModelChange)="garder()"
              [attr.aria-invalid]="!!erreurs().datePrevue" aria-describedby="date-err" />
            @if (erreurs().datePrevue) { <span id="date-err" class="erreur">{{ erreurs().datePrevue }}</span> }
          </div>
          <fieldset class="pile-petite">
            <legend>Lieu de la prestation</legend>
            <div class="champ">
              <label for="commune">Commune</label>
              <select id="commune" name="commune" [(ngModel)]="b.saisie.commune" (ngModelChange)="garder()">
                @for (c of communes; track c) { <option [value]="c">{{ c }}</option> }
              </select>
            </div>
            <div class="champ">
              <label for="quartier">Quartier</label>
              <input id="quartier" name="quartier" type="text" [(ngModel)]="b.saisie.quartier" (ngModelChange)="garder()"
                [attr.aria-invalid]="!!erreurs().quartier" aria-describedby="quartier-err" />
              @if (erreurs().quartier) { <span id="quartier-err" class="erreur">{{ erreurs().quartier }}</span> }
            </div>
            <div class="champ">
              <label for="repere">Point de repère (facultatif)</label>
              <input id="repere" name="repere" type="text" placeholder="Exemple : en face de l'école primaire" [(ngModel)]="b.saisie.repere" (ngModelChange)="garder()" />
            </div>
            <div class="champ">
              <span class="gras">Position GPS (facultative)</span>
              @if (b.saisie.position; as pos) {
                <p class="encart petit" data-test="position-gps">Position simulée : {{ position(pos) }} (à {{ pos.precisionMetres }} m près).
                  Maquette : aucune position réelle n'est lue.</p>
                <button type="button" class="btn btn-neutre" (click)="retirerPosition()">Retirer la position</button>
              } @else {
                <button type="button" class="btn btn-neutre" (click)="ajouterPosition()" data-test="ajouter-gps"><app-icone nom="carte" />Ajouter ma position (simulée)</button>
                <span class="aide">Utile si l'adresse est difficile à trouver. La commune, le quartier et le repère suffisent.</span>
              }
            </div>
          </fieldset>
          <p class="encart encart-ocre petit">Ne versez jamais d'acompte avant la prestation. Le paiement se fait directement au professionnel.</p>
          <button type="submit" class="btn btn-primaire btn-bloc" data-test="envoyer-demande">{{ enAttente() ? 'Demande en attente du réseau' : 'Vérifier et envoyer' }}</button>
          <p class="aide centre">Brouillon conservé automatiquement sur ce téléphone.</p>
        </form>
      } @else {
        <p class="vide">Professionnel introuvable.</p>
      }
    </div>
  `,
  styles: `.photos-demande { display: flex; flex-wrap: wrap; gap: 8px; }
    .choix-photo { display: grid; grid-template-columns: auto 110px; gap: 6px; align-items: center; cursor: pointer; min-height: 44px; }
    .choix-photo input { width: 24px; height: 24px; }`,
})
export class DemandePage implements OnInit {
  private readonly profils = inject(Profils);
  private readonly prestations = inject(Prestations);
  private readonly comptes = inject(Comptes);
  private readonly brouillons = inject(Brouillons);
  private readonly retours = inject(Retours);
  private readonly router = inject(Router);
  protected readonly reseau = inject(Reseau);
  protected readonly horloge = inject(Horloge);
  readonly proId = input.required<string>();
  /** Ouverte depuis la conversation (« Envoyer ma demande »). */
  readonly conversation = input<string | undefined>(undefined);
  private readonly messagerie = inject(Messagerie);
  protected readonly verification = signal(false);
  protected readonly choix = signal(0);
  protected readonly libellePhoto = libellePhoto;
  /** Photos jointes par le client dans la conversation avec ce professionnel : la demande propose de les reprendre. */
  protected readonly photosConversation = computed(() => {
    const moi = this.comptes.courant();
    return moi ? photosDuClient(this.messagerie.duCouple(moi.id, this.proId())) : [];
  });
  protected readonly communes = COMMUNES;
  protected readonly erreurs = signal<Partial<Record<keyof SaisieDemande, string>>>({});
  protected readonly vue = computed(() => this.profils.vue(this.proId()));
  protected b!: Brouillon;
  private readonly cle = signal('');
  protected readonly enAttente = computed(() => !!this.cle() && this.reseau.estEnAttente(`envoi:${this.cle()}`));

  constructor() {
    // Au retour du réseau, la demande est créée : on prévient et on ouvre son suivi.
    effect(() => {
      const cle = this.cle();
      const creee = this.prestations.toutes().find((p) => p.cleEnvoi === cle);
      if (cle && creee) untracked(() => this.terminer(creee.id, 'Demande envoyée au professionnel.'));
    });
  }

  private get cleBrouillon(): string {
    return `demande:${this.proId()}`;
  }

  ngOnInit(): void {
    let existant = this.brouillons.lire<Brouillon>(this.cleBrouillon);
    // Brouillon déjà envoyé (au retour du réseau, page fermée) : on repart d'une saisie vide.
    if (existant && this.prestations.toutes().some((p) => p.cleEnvoi === existant!.cle)) {
      this.brouillons.effacer(this.cleBrouillon);
      existant = undefined;
    }
    const client = this.comptes.courant();
    const v = this.vue();
    this.b = existant ?? {
      cle: `${client?.id ?? 'anonyme'}-${this.proId()}-${Date.now().toString(36)}`,
      saisie: {
        proCompteId: this.proId(),
        metier: (v?.profil.metiers[0] ?? 'electricien') as Metier,
        besoin: '',
        datePrevue: ajouterJours(this.horloge.maintenant(), 1).slice(0, 10) + 'T10:00',
        commune: client?.commune ?? 'Gombe',
        quartier: '',
        repere: '',
      },
    };
    // Depuis la conversation, les photos du client sont proposées cochées ; il peut les retirer.
    if (!existant && this.conversation()) this.b.saisie.photos = this.photosConversation();
    if (existant && this.reseau.estEnAttente(`envoi:${existant.cle}`)) this.cle.set(existant.cle);
  }

  protected libelle(m: Metier): string {
    return libelleMetier(m);
  }

  protected position(p: PositionGps): string {
    return formatPosition(p);
  }

  protected ajouterPosition(): void {
    this.b.saisie.position = positionSimulee(this.b.saisie.commune, this.b.cle);
    this.garder();
  }

  protected retirerPosition(): void {
    this.b.saisie.position = undefined;
    this.garder();
  }

  protected photoChoisie(id: string): boolean {
    this.choix();
    return !!this.b.saisie.photos?.some((p) => p.id === id);
  }

  protected basculerPhoto(p: PhotoJointe): void {
    const actuelles = this.b.saisie.photos ?? [];
    this.b.saisie.photos = actuelles.some((x) => x.id === p.id) ? actuelles.filter((x) => x.id !== p.id) : [...actuelles, p];
    this.choix.update((n) => n + 1);
    this.garder();
  }

  protected garder(): void {
    this.brouillons.ecrire(this.cleBrouillon, { cle: this.b.cle, saisie: { ...this.b.saisie } });
  }

  protected envoyer(): void {
    const client = this.comptes.courant();
    if (!client || client.role !== 'client') {
      this.router.navigate(['/compte/connexion'], { queryParams: { retour: `/demande/${this.proId()}` } });
      return;
    }
    const erreurs = this.prestations.verifierSaisie(this.b.saisie);
    this.erreurs.set(erreurs);
    if (Object.keys(erreurs).length) return;
    this.garder();
    // Le client vérifie avant d'envoyer.
    this.verification.set(true);
    setTimeout(() => document.querySelector('[data-test="verification-demande"]')?.scrollIntoView({ block: 'start' }), 0);
  }

  protected confirmer(): void {
    const client = this.comptes.courant();
    if (!client || client.role !== 'client') return;
    const r = this.prestations.envoyerDemande(client.id, this.b.saisie, this.b.cle);
    if (!r.ok) {
      this.retours.afficher(r.raison, 'erreur');
      return;
    }
    if (r.reseau === 'envoye') {
      const p = this.prestations.toutes().find((x) => x.cleEnvoi === this.b.cle);
      if (p) this.terminer(p.id, 'Demande envoyée au professionnel.');
      return;
    }
    this.cle.set(this.b.cle);
    this.retours.afficher(
      r.reseau === 'deja_en_attente'
        ? 'Cette demande est déjà en attente : elle ne sera envoyée qu\'une fois.'
        : 'Pas de réseau. Votre demande est gardée et partira au retour du réseau.',
      'attente',
    );
  }

  private terminer(id: string, message: string): void {
    this.brouillons.effacer(this.cleBrouillon);
    this.cle.set('');
    this.retours.afficher(message);
    this.router.navigate(['/mes-demandes', id]);
  }
}
