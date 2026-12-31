import { ChangeDetectionStrategy, Component, computed, effect, inject, input, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Comptes } from '../../socle/comptes.service';
import { AccesRefuse } from '../../socle/ui/acces-refuse.component';
import { Avatar } from '../../socle/ui/avatar.component';
import { Icone } from '../../socle/ui/icone.component';
import { Retours } from '../../socle/ui/retours.service';
import { Acteur } from '../modeles';
import { Messagerie } from '../services/messagerie.service';
import { Fil } from '../ui/fil.component';
import { FonctionEnvoi, SaisieMessage } from '../ui/saisie-message.component';
import { Signaler } from '../ui/signaler.component';

/**
 * FP14 : une conversation, vue par le client ou par le professionnel. Les étapes de la demande et du devis
 * s'y affichent (R16). Une personne étrangère à la conversation voit « Accès refusé ».
 */
@Component({
  selector: 'app-conversation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AccesRefuse, Avatar, Icone, Fil, SaisieMessage, Signaler],
  template: `
    @if (!couple()) {
      <div class="conteneur"><p class="vide">Conversation introuvable.</p></div>
    } @else if (!cote()) {
      <div class="conteneur"><app-acces-refuse message="Cette conversation ne vous concerne pas : seuls le client et le professionnel concernés peuvent la lire." [retour]="retourRefus()" /></div>
    } @else {
      <div class="pile page-conv" [class.conteneur]="cote() === 'client'" [class.conteneur-etroit]="cote() === 'client'" data-test="conversation-ouverte">
        <p class="fil-ariane"><a [routerLink]="base()">Messages</a></p>
        <header class="tete">
          <app-avatar [nom]="nomAutre()" [taille]="44" />
          <div>
            <h1 style="margin:0">{{ nomAutre() }}</h1>
            @if (cote() === 'client') {
              <a class="petit" [routerLink]="['/professionnels', couple()!.proCompteId]">Voir sa fiche</a>
            } @else {
              <span class="petit discret">Client</span>
            }
          </div>
        </header>

        <div class="rangee actions">
          @if (cote() === 'client') {
            <a class="btn btn-primaire" [routerLink]="['/demande', couple()!.proCompteId]" [queryParams]="{ conversation: id() }" data-test="envoyer-ma-demande"><app-icone nom="enveloppe" />Envoyer ma demande</a>
          }
          @if (relance().ok) {
            <a class="btn" [routerLink]="[base(), id(), 'relance']" data-test="relancer-whatsapp"><app-icone nom="partager" />Relancer sur WhatsApp</a>
          }
        </div>
        @if (!relance().ok) {
          <p class="aide" data-test="relance-indisponible"><app-icone nom="info" [taille]="14" /> Relance sur WhatsApp : {{ raisonRelance() }}</p>
        }
        @if (cote() === 'client') {
          <p class="aide">Discuter d'abord est conseillé, pas obligatoire. Quand vous êtes d'accord sur le besoin, la date et une idée du prix, envoyez votre demande.</p>
        }

        <app-fil [conversation]="conversation()" [cote]="cote()" [enAttente]="attente()" [nomClient]="nomClient()" [nomPro]="nomPro()"
          [texteVide]="cote() === 'client' ? 'Présentez votre besoin. Vous pouvez joindre des photos du problème.' : 'Aucun message pour le moment.'" />

        @if (verdict().ok) {
          <app-saisie-message [cleBrouillon]="cleBrouillon()" [envoi]="envoi" />
        } @else {
          <p class="encart encart-ocre" role="status" data-test="ecriture-impossible">{{ verdictTexte() }}</p>
        }

        <section class="rangee securite" aria-label="Sécurité de la conversation">
          @if (jaiBloque()) {
            <button type="button" class="btn btn-neutre" (click)="bloquer(false)" data-test="debloquer">Débloquer {{ nomAutre() }}</button>
          } @else {
            <button type="button" class="btn btn-lien petit" (click)="bloquer(true)" data-test="bloquer"><app-icone nom="croix" [taille]="16" />Bloquer {{ nomAutre() }}</button>
          }
          <app-signaler [cible]="{ type: 'conversation', id: id() }" libelle="cette conversation" />
        </section>
        <p class="aide">Un message envoyé ne se modifie pas et ne se supprime pas. L'équipe Servisûr ne lit une conversation que si elle est signalée.</p>
      </div>
    }
  `,
  styles: `
    .tete { display: flex; gap: 12px; align-items: center; }
    .actions { gap: 8px; margin-bottom: 8px; }
    .securite { border-top: 1px solid var(--bordure); padding-top: 8px; gap: 8px; align-items: center; }
    .fil-ariane { margin: 0; }
  `,
})
export class ConversationPage {
  private readonly messagerie = inject(Messagerie);
  private readonly comptes = inject(Comptes);
  private readonly retours = inject(Retours);
  readonly id = input.required<string>();

  protected readonly couple = computed(() => this.messagerie.coupleDe(this.id()));
  protected readonly conversation = computed(() => this.messagerie.parId(this.id()));
  protected readonly cote = computed<Acteur | null>(() => {
    const c = this.couple();
    return c ? this.messagerie.coteDe(c, this.comptes.courant()?.id) : null;
  });
  protected readonly base = computed(() => (this.cote() === 'pro' ? '/espace-pro/messages' : '/messages'));
  protected readonly retourRefus = computed(() => {
    const r = this.comptes.role();
    return r === 'pro' ? '/espace-pro/messages' : r === 'admin' ? '/admin/signalements' : '/messages';
  });
  protected readonly nomClient = computed(() => this.comptes.nom(this.couple()?.clientCompteId ?? ''));
  protected readonly nomPro = computed(() => this.comptes.nom(this.couple()?.proCompteId ?? ''));
  protected readonly nomAutre = computed(() => (this.cote() === 'client' ? this.nomPro() : this.nomClient()));
  protected readonly attente = computed(() => {
    const c = this.couple();
    return c ? this.messagerie.enAttente(c.clientCompteId, c.proCompteId) : [];
  });
  protected readonly verdict = computed(() => {
    const c = this.couple();
    const cote = this.cote();
    return c && cote ? this.messagerie.verdictEcriture(c.clientCompteId, c.proCompteId, cote) : { ok: false as const, raison: '' };
  });
  protected readonly verdictTexte = computed(() => {
    const v = this.verdict();
    return v.ok ? '' : v.raison;
  });
  protected readonly relance = computed(() => {
    const c = this.couple();
    const cote = this.cote();
    return c && cote ? this.messagerie.verdictRelance(c.clientCompteId, c.proCompteId, cote) : { ok: false as const, raison: '' };
  });
  protected readonly raisonRelance = computed(() => {
    const r = this.relance();
    return r.ok ? '' : r.raison;
  });
  protected readonly jaiBloque = computed(() => !!this.cote() && !!this.conversation()?.bloquePar.includes(this.cote()!));
  /** Même clé que la page « Contacter » : le message commencé avant la connexion est retrouvé. */
  protected readonly cleBrouillon = computed(() => {
    const c = this.couple();
    return this.cote() === 'client' ? `message:${c?.proCompteId}` : `message:${c?.clientCompteId}`;
  });

  protected readonly envoi: FonctionEnvoi = (texte, photos, cle) => {
    const c = this.couple();
    const cote = this.cote();
    if (!c || !cote) return { ok: false, raison: 'Conversation introuvable.' };
    return this.messagerie.envoyer(c.clientCompteId, c.proCompteId, cote, texte, photos, cle);
  };

  constructor() {
    // Ouvrir la conversation marque les messages comme lus, et fait défiler jusqu'au dernier.
    effect(() => {
      const c = this.conversation();
      const cote = this.cote();
      const n = (c?.messages.length ?? 0) + this.attente().length;
      if (!cote) return;
      untracked(() => {
        if (c) this.messagerie.marquerLu(c.id, cote);
        if (n) setTimeout(() => document.querySelector('[data-test="fil"] > li:last-child')?.scrollIntoView({ block: 'end' }), 0);
      });
    });
  }

  protected async bloquer(valeur: boolean): Promise<void> {
    const moi = this.comptes.courant();
    if (!moi) return;
    if (valeur) {
      const ok = await this.retours.confirmer({
        titre: `Bloquer ${this.nomAutre()} ?`,
        message: 'Cette personne ne pourra plus vous écrire ici, ni vous relancer. Vous pourrez la débloquer plus tard. Pour une arnaque, signalez aussi la conversation.',
        confirmer: 'Bloquer',
        danger: true,
      });
      if (!ok) return;
    }
    const err = this.messagerie.bloquer(this.id(), moi.id, valeur);
    this.retours.afficher(err ?? (valeur ? `${this.nomAutre()} est bloqué.` : `${this.nomAutre()} est débloqué.`), err ? 'erreur' : 'succes');
  }
}
