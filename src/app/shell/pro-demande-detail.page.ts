import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Crm } from '../crm/services/crm.service';
import { StatutPrestation } from '../marketplace/modeles';
import { actionsPossibles, contactVisible, LIBELLES_STATUT } from '../marketplace/regles/cycle-de-vie';
import { Prestations } from '../marketplace/services/prestations.service';
import { StatutPrestationComponent } from '../marketplace/ui/reperes.component';
import { Photo } from '../marketplace/ui/photo.component';
import { idConversation } from '../marketplace/regles/messagerie';
import { Communication } from '../socle/communication.service';
import { Comptes } from '../socle/comptes.service';
import { Horloge } from '../socle/horloge.service';
import { Reseau } from '../socle/reseau.service';
import { formatPosition, PositionGps } from '../socle/referentiel/plan';
import { formatTelephone } from '../socle/referentiel/telephone';
import { AccesRefuse } from '../socle/ui/acces-refuse.component';
import { Icone } from '../socle/ui/icone.component';
import { DateFrPipe, TelephonePipe } from '../socle/ui/pipes';
import { Retours } from '../socle/ui/retours.service';

/**
 * Détail d'une demande reçue. Après acceptation, l'écran montre ce que le CRM a reçu
 * par l'événement « Demande acceptée » : la fiche client et le rendez-vous (FP13).
 */
@Component({
  selector: 'app-pro-demande-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AccesRefuse, Icone, DateFrPipe, TelephonePipe, StatutPrestationComponent, Photo],
  styles: `.photos-dem { display: flex; gap: 8px; flex-wrap: wrap; } .photos-dem li { width: 120px; }`,
  template: `
    @if (p(); as p) {
      @if (p.proCompteId !== comptes.courant()?.id) {
        <app-acces-refuse message="Cette demande a été envoyée à un autre professionnel." retour="/espace-pro/demandes" />
      } @else {
        <div class="pile">
          <p class="fil"><a routerLink="/espace-pro/demandes">Demandes reçues</a></p>
          <div class="titre-page"><h1>{{ p.besoin }}</h1><app-statut-prestation [statut]="p.statut" /></div>

          @if (fiche(); as f) {
            <section class="encart pile-petite" [class.surligne]="recente()" role="status" data-test="crm-cree" aria-labelledby="t-crm">
              <h2 id="t-crm" style="margin:0"><app-icone nom="check" /> Dans votre CRM, sans ressaisie</h2>
              <p class="petit" style="margin:0">{{ issueTexte() }}</p>
              <div class="rangee">
                <a class="btn" [routerLink]="['/espace-pro/clients', f.id]" data-test="lien-fiche"><app-icone nom="utilisateur" />Fiche de {{ f.nom }}</a>
                @if (rdv(); as r) { <a class="btn" routerLink="/espace-pro/planning"><app-icone nom="calendrier" />Rendez-vous du {{ r.date | dateFr: 'court' }} à {{ r.date | dateFr: 'heure' }}</a> }
              </div>
            </section>
          }

          <section class="carte pile-petite">
            <dl class="details">
              <dt>Client</dt><dd>{{ comptes.nom(p.clientCompteId) }}</dd>
              <dt>Téléphone</dt><dd>@if (contact()) { {{ telClient() | telephone }} } @else { {{ telClient() | telephone: true }} <span class="petit discret">(visible après acceptation)</span> }</dd>
              <dt>Date souhaitée</dt><dd>{{ p.datePrevue | dateFr: 'dateHeure' }}</dd>
              <dt>Lieu</dt><dd>{{ p.commune }}, {{ p.quartier }}{{ p.repere ? ', ' + p.repere : '' }}</dd>
              @if (p.position; as pos) { <dt>Position GPS</dt><dd>{{ position(pos) }} (simulée, à {{ pos.precisionMetres }} m près)</dd> }
              <dt>Reçue le</dt><dd>{{ p.creeLe | dateFr: 'dateHeure' }}</dd>
            </dl>
            @if (p.photos?.length) {
              <ul class="liste-nue photos-dem" aria-label="Photos jointes par le client">
                @for (ph of p.photos; track ph.id) { <li><app-photo [photo]="ph" /></li> }
              </ul>
            }
            <div class="rangee">
              <a class="btn btn-neutre" [routerLink]="['/espace-pro/messages', idConv()]" data-test="voir-conversation"><app-icone nom="message" />Conversation avec {{ comptes.nom(p.clientCompteId) }}</a>
              @if (fiche(); as f) {
                @if (p.statut === 'acceptee') {
                  <a class="btn btn-neutre" routerLink="/espace-pro/devis/nouveau" [queryParams]="{ client: f.id }" data-test="etablir-devis"><app-icone nom="document" />Établir un devis (facultatif)</a>
                }
              }
            </div>
            @if (contact() && (p.statut === 'acceptee' || p.statut === 'realisee')) {
              <div class="rangee">
                <button type="button" class="btn" (click)="appeler()"><app-icone nom="telephone" />Appeler</button>
                <button type="button" class="btn" (click)="whatsapp()"><app-icone nom="message" />WhatsApp</button>
              </div>
            }
          </section>

          @if (actions().length) {
            <section class="rangee" aria-label="Actions">
              @if (actions().includes('acceptee')) { <button type="button" class="btn btn-primaire" (click)="changer('acceptee')" data-test="accepter">Accepter la demande</button> }
              @if (actions().includes('refusee')) { <button type="button" class="btn btn-danger" (click)="changer('refusee')">Refuser</button> }
              @if (actions().includes('realisee')) { <button type="button" class="btn btn-primaire" (click)="changer('realisee')" data-test="declarer-realisee">Déclarer la prestation réalisée</button> }
              @if (actions().includes('annulee')) { <button type="button" class="btn btn-danger" (click)="changer('annulee')">Annuler la prestation</button> }
            </section>
          }
          @if (actions().includes('acceptee')) {
            <p class="aide" data-test="sens-acceptee">Accepter, c'est prendre la demande et la date. L'accord sur le prix, c'est le devis accepté ; il reste facultatif pour une petite intervention.</p>
          }
          @if (attente()) {
            <p class="encart encart-ocre" role="status">Pas de réseau : votre action est en attente. Elle partira une seule fois au retour du réseau.</p>
          }
          @if (p.statut === 'realisee') { <p class="aide">Le client doit maintenant confirmer. Sa confirmation ouvre l'avis.</p> }

          <section class="carte" aria-labelledby="t-hist">
            <h2 id="t-hist">Historique</h2>
            <ol class="liste-nue pile-petite petit">
              @for (h of p.historique; track $index) {
                <li><span class="gras">{{ libelles[h.statut] }}</span> le {{ h.date | dateFr: 'dateHeure' }} par {{ h.par === 'pro' ? 'vous' : 'le client' }}</li>
              }
            </ol>
          </section>
        </div>
      }
    } @else {
      <p class="vide">Demande introuvable.</p>
    }
  `,
})
export class ProDemandeDetailPage {
  private readonly prestations = inject(Prestations);
  private readonly crm = inject(Crm);
  protected readonly comptes = inject(Comptes);
  private readonly horloge = inject(Horloge);
  private readonly retours = inject(Retours);
  private readonly com = inject(Communication);
  private readonly reseau = inject(Reseau);
  readonly id = input.required<string>();
  protected readonly libelles = LIBELLES_STATUT;

  protected readonly p = computed(() => this.prestations.parId(this.id()));
  protected readonly idConv = computed(() => (this.p() ? idConversation(this.p()!.clientCompteId, this.p()!.proCompteId) : ''));
  protected readonly actions = computed(() => (this.p() ? actionsPossibles(this.p()!, 'pro', this.horloge.maintenant()) : []));
  protected readonly contact = computed(() => !!this.p() && contactVisible(this.p()!));
  protected readonly telClient = computed(() => this.comptes.parId(this.p()?.clientCompteId ?? '')?.telephone ?? '');
  protected readonly fiche = computed(() => this.crm.ficheDeDemande(this.id()));
  protected readonly rdv = computed(() => this.crm.rdvDeDemande(this.id()));
  protected readonly recente = computed(() => this.crm.derniereIntegration()?.demandeId === this.id());
  protected readonly issueTexte = computed(() => {
    const i = this.crm.derniereIntegration();
    if (i?.demandeId === this.id()) {
      return i.issue === 'creee'
        ? "L'acceptation vient de créer la fiche client et le rendez-vous dans votre fichier."
        : 'Ce numéro était déjà dans votre fichier : la fiche existante a été complétée, et le rendez-vous ajouté.';
    }
    return 'La fiche client et le rendez-vous ont été créés automatiquement à l\'acceptation.';
  });
  protected readonly attente = computed(() =>
    this.reseau.fileAttente().some((a) => a.cle.startsWith(`transition:${this.id()}:`)),
  );

  protected position(p: PositionGps): string {
    return formatPosition(p);
  }

  protected async changer(vers: StatutPrestation): Promise<void> {
    const p = this.p();
    const moi = this.comptes.courant();
    if (!p || !moi) return;
    if (vers !== 'acceptee') {
      const textes: Partial<Record<StatutPrestation, { titre: string; message: string; confirmer: string; danger?: boolean }>> = {
        refusee: { titre: 'Refuser cette demande ?', message: 'Le client sera prévenu et pourra chercher un autre professionnel.', confirmer: 'Refuser', danger: true },
        annulee: { titre: 'Annuler cette prestation ?', message: 'Le client sera prévenu et le rendez-vous retiré de votre planning.', confirmer: 'Annuler la prestation', danger: true },
        realisee: { titre: 'Déclarer la prestation réalisée ?', message: 'Le client sera invité à confirmer, puis à donner son avis.', confirmer: 'Déclarer réalisée' },
      };
      const ok = await this.retours.confirmer({ ...textes[vers]!, annuler: 'Retour' });
      if (!ok) return;
    }
    const r = this.prestations.changerStatut(p.id, vers, 'pro', moi.id);
    if (!r.ok) {
      this.retours.afficher(r.raison, 'erreur');
      return;
    }
    if (r.reseau !== 'envoye') {
      this.retours.afficher(r.reseau === 'deja_en_attente' ? 'Action déjà en attente : elle ne partira qu\'une fois.' : 'Pas de réseau : action en attente.', 'attente');
      return;
    }
    const messages: Partial<Record<StatutPrestation, string>> = {
      acceptee: 'Demande acceptée : vous prenez la demande et la date. Fiche client et rendez-vous créés dans votre CRM.',
      refusee: 'Demande refusée.',
      realisee: 'Prestation déclarée réalisée. Le client est invité à confirmer.',
      annulee: 'Prestation annulée.',
    };
    this.retours.afficher(messages[vers] ?? 'Fait.');
  }

  protected appeler(): void {
    this.retours.afficher(`Appel simulé vers ${formatTelephone(this.telClient())}. Maquette : aucun appel n'est passé.`, 'info');
  }

  protected whatsapp(): void {
    const moi = this.comptes.courant();
    this.com.envoyer({ canal: 'whatsapp', de: moi?.telephone, a: this.telClient(), objet: 'Message WhatsApp du professionnel', corps: `Bonjour, c'est ${moi?.nom}, je vous contacte pour votre demande Servisûr.` });
    this.retours.afficher('WhatsApp simulé : le message est dans la boîte d\'envoi de la démo.', 'info');
  }
}
