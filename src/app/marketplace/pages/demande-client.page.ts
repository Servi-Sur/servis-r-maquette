import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Communication } from '../../socle/communication.service';
import { Comptes } from '../../socle/comptes.service';
import { Horloge } from '../../socle/horloge.service';
import { Icone } from '../../socle/ui/icone.component';
import { DateFrPipe, TelephonePipe } from '../../socle/ui/pipes';
import { Retours } from '../../socle/ui/retours.service';
import { formatTelephone } from '../../socle/referentiel/telephone';
import { StatutPrestation } from '../modeles';
import { actionsPossibles, contactVisible, LIBELLES_STATUT } from '../regles/cycle-de-vie';
import { AvisService } from '../services/avis.service';
import { Prestations } from '../services/prestations.service';
import { Etoiles, StatutPrestationComponent } from '../ui/reperes.component';
import { Signaler } from '../ui/signaler.component';
import { Photo } from '../ui/photo.component';
import { idConversation } from '../regles/messagerie';

/** Suivi d'une demande côté client : statut, contact (FP5), confirmation (R3) et avis (FP6). */
@Component({
  selector: 'app-demande-client',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, Icone, DateFrPipe, TelephonePipe, StatutPrestationComponent, Etoiles, Signaler, Photo],
  template: `
    <div class="conteneur conteneur-etroit pile">
      <p class="fil"><a routerLink="/mes-demandes">Mes demandes</a></p>
      @if (p(); as p) {
        @if (p.clientCompteId !== comptes.courant()?.id) {
          <div class="encart encart-rouge" role="alert">Cette demande ne vous concerne pas.</div>
        } @else {
          <div class="titre-page">
            <h1>{{ p.besoin }}</h1>
            <app-statut-prestation [statut]="p.statut" />
          </div>
          <section class="carte pile-petite">
            <dl class="details">
              <dt>Professionnel</dt><dd><a [routerLink]="['/professionnels', p.proCompteId]">{{ comptes.nom(p.proCompteId) }}</a></dd>
              <dt>Date prévue</dt><dd>{{ p.datePrevue | dateFr: 'dateHeure' }}</dd>
              <dt>Lieu</dt><dd>{{ p.commune }}, {{ p.quartier }}{{ p.repere ? ', ' + p.repere : '' }}</dd>
              <dt>Téléphone</dt>
              <dd data-test="telephone-pro">
                @if (contact()) { {{ telPro() | telephone }} } @else { {{ telPro() | telephone: true }} <span class="petit discret">(visible après acceptation)</span> }
              </dd>
            </dl>
            @if (p.photos?.length) {
              <ul class="liste-nue photos-dem" aria-label="Photos jointes à la demande">
                @for (ph of p.photos; track ph.id) { <li><app-photo [photo]="ph" /></li> }
              </ul>
            }
            <a class="btn btn-neutre" [routerLink]="['/messages', idConv()]" data-test="voir-conversation"><app-icone nom="message" />Conversation avec {{ comptes.nom(p.proCompteId) }}</a>
            @if (contact() && p.statut !== 'annulee') {
              <div class="rangee">
                <button type="button" class="btn" (click)="appeler()"><app-icone nom="telephone" />Appeler</button>
                <button type="button" class="btn" (click)="whatsapp()"><app-icone nom="message" />WhatsApp</button>
              </div>
            }
          </section>

          @if (p.statut === 'acceptee') {
            <p class="aide" data-test="sens-acceptee">« Acceptée » : le professionnel prend votre demande et la date. L'accord sur le prix, c'est le devis accepté ; il reste facultatif pour une petite intervention.
              Sans accord, vous pouvez annuler la demande : il n'y aura pas d'avis.</p>
          }
          @if (p.statut === 'realisee') {
            <div class="encart" role="status"><p style="margin:0">Le professionnel a déclaré la prestation réalisée. Confirmez-la si c'est bien le cas : vous pourrez ensuite donner votre avis.</p></div>
          }
          @if (p.statut === 'acceptee' && peutConfirmer()) {
            <div class="encart" role="status"><p style="margin:0">La date prévue est passée. Vous pouvez confirmer la prestation sans attendre la déclaration du professionnel.</p></div>
          }

          @if (actions().length) {
            <section class="rangee" aria-label="Actions">
              @if (peutConfirmer()) {
                <button type="button" class="btn btn-primaire" (click)="changer('confirmee')" data-test="confirmer">Confirmer la prestation</button>
              }
              @if (actions().includes('annulee')) {
                <button type="button" class="btn btn-danger" (click)="changer('annulee')">Annuler la demande</button>
              }
            </section>
          }

          @if (p.statut === 'confirmee') {
            @if (avis(); as a) {
              <section class="carte pile-petite" aria-labelledby="t-avis">
                <h2 id="t-avis">Votre avis</h2>
                <app-etoiles [note]="a.note" />
                @if (a.commentaire) { <p>{{ a.commentaire }}</p> }
                @if (a.reponse) { <p class="petit"><span class="gras">Réponse :</span> {{ a.reponse.texte }}</p> }
                <p class="aide">Une prestation confirmée donne droit à un seul avis.</p>
              </section>
            } @else {
              <form class="carte pile" (ngSubmit)="publierAvis()" aria-labelledby="t-noter" data-test="form-avis">
                <h2 id="t-noter">Donner votre avis</h2>
                <fieldset>
                  <legend>Note</legend>
                  <div class="notes">
                    @for (n of [1, 2, 3, 4, 5]; track n) {
                      <label class="note" [class.choisie]="note() === n">
                        <input type="radio" name="note" [value]="n" [checked]="note() === n" (change)="note.set(n)" class="visuellement-cache" />
                        <app-icone nom="etoile" [taille]="28" [plein]="n <= note()" /><span>{{ n }}</span>
                      </label>
                    }
                  </div>
                  @if (erreurAvis()) { <span class="erreur">{{ erreurAvis() }}</span> }
                </fieldset>
                <div class="champ">
                  <label for="commentaire">Commentaire (facultatif)</label>
                  <textarea id="commentaire" name="commentaire" [(ngModel)]="commentaire"></textarea>
                </div>
                <button type="submit" class="btn btn-primaire">Publier mon avis</button>
              </form>
            }
          } @else if (p.statut !== 'annulee' && p.statut !== 'refusee') {
            <p class="aide">L'avis sera possible après votre confirmation de la prestation.</p>
          }

          <section class="carte" aria-labelledby="t-hist">
            <h2 id="t-hist">Historique</h2>
            <ol class="liste-nue pile-petite petit">
              @for (h of p.historique; track $index) {
                <li><span class="gras">{{ libelles[h.statut] }}</span> le {{ h.date | dateFr: 'dateHeure' }} par {{ h.par === 'client' ? 'vous' : 'le professionnel' }}</li>
              }
            </ol>
          </section>
          <app-signaler [cible]="{ type: 'profil', id: p.proCompteId }" libelle="ce professionnel" />
        }
      } @else {
        <p class="vide">Demande introuvable.</p>
      }
    </div>
  `,
  styles: `.photos-dem { display: flex; gap: 8px; flex-wrap: wrap; } .photos-dem li { width: 120px; }
    .notes { display: flex; gap: 4px; flex-wrap: wrap; }
    .note { display: inline-flex; flex-direction: column; align-items: center; min-width: 48px; min-height: 56px; padding: 4px; border-radius: var(--rayon); cursor: pointer; border: 1px solid var(--bordure-champ); }
    .note app-icone { color: var(--ocre); }
    .note.choisie { border-color: var(--vert); background: var(--vert-clair); font-weight: 600; }
    .note:focus-within { outline: 2px solid var(--vert); outline-offset: 2px; }`,
})
export class DemandeClientPage {
  private readonly prestations = inject(Prestations);
  private readonly avisService = inject(AvisService);
  protected readonly comptes = inject(Comptes);
  private readonly horloge = inject(Horloge);
  private readonly retours = inject(Retours);
  private readonly com = inject(Communication);
  readonly id = input.required<string>();
  protected readonly libelles = LIBELLES_STATUT;
  protected readonly note = signal(0);
  protected readonly erreurAvis = signal('');
  protected commentaire = '';

  protected readonly p = computed(() => this.prestations.parId(this.id()));
  protected readonly idConv = computed(() => (this.p() ? idConversation(this.p()!.clientCompteId, this.p()!.proCompteId) : ''));
  protected readonly contact = computed(() => !!this.p() && contactVisible(this.p()!));
  protected readonly telPro = computed(() => this.comptes.parId(this.p()?.proCompteId ?? '')?.telephone ?? '');
  protected readonly actions = computed(() => (this.p() ? actionsPossibles(this.p()!, 'client', this.horloge.maintenant()) : []));
  protected readonly peutConfirmer = computed(() => this.actions().includes('confirmee'));
  protected readonly avis = computed(() => this.avisService.dePrestation(this.id()));

  protected async changer(vers: StatutPrestation): Promise<void> {
    const p = this.p();
    const moi = this.comptes.courant();
    if (!p || !moi) return;
    const ok = await this.retours.confirmer(
      vers === 'annulee'
        ? { titre: 'Annuler cette demande ?', message: 'Le professionnel sera prévenu. Cette action est définitive.', confirmer: 'Annuler la demande', annuler: 'Garder', danger: true }
        : { titre: 'Confirmer la prestation ?', message: 'Confirmez seulement si le travail a bien été fait. Elle comptera dans la réputation du professionnel.', confirmer: 'Confirmer' },
    );
    if (!ok) return;
    const r = this.prestations.changerStatut(p.id, vers, 'client', moi.id);
    if (!r.ok) this.retours.afficher(r.raison, 'erreur');
    else if (r.reseau !== 'envoye') this.retours.afficher('Pas de réseau : action en attente, elle partira au retour du réseau.', 'attente');
    else this.retours.afficher(vers === 'annulee' ? 'Demande annulée.' : 'Prestation confirmée. Vous pouvez donner votre avis.');
  }

  protected publierAvis(): void {
    const moi = this.comptes.courant();
    if (!moi) return;
    const r = this.avisService.publier(this.id(), moi.id, this.note(), this.commentaire);
    if (!r.ok) {
      this.erreurAvis.set(r.raison);
      return;
    }
    this.retours.afficher('Merci, votre avis est publié.');
  }

  protected appeler(): void {
    this.retours.afficher(`Appel simulé vers ${formatTelephone(this.telPro())}. Maquette : aucun appel n'est passé.`, 'info');
  }

  protected whatsapp(): void {
    const moi = this.comptes.courant();
    this.com.envoyer({
      canal: 'whatsapp', de: moi?.telephone, a: this.telPro(), objet: 'Message WhatsApp du client',
      corps: `Bonjour, c'est ${moi?.nom} (demande Servisûr : ${this.p()?.besoin}).`,
    });
    this.retours.afficher('WhatsApp simulé : le message est dans la boîte d\'envoi de la démo.', 'info');
  }
}
