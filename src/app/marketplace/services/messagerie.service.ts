import { computed, inject, Injectable } from '@angular/core';
import { Communication } from '../../socle/communication.service';
import { Comptes } from '../../socle/comptes.service';
import { Horloge } from '../../socle/horloge.service';
import { peutAgir } from '../../socle/regles/comptes';
import { Reseau, Resultat } from '../../socle/reseau.service';
import { Compte } from '../../socle/socle.modeles';
import { EtatMarketplaceService } from '../etat-marketplace';
import { Acteur, Conversation, EtapeConversation, MessageConversation, PhotoJointe } from '../modeles';
import { contactVisible } from '../regles/cycle-de-vie';
import {
  adminPeutLire, ajouterMessage, autre, idConversation, marquerLu, nonLus, nouvelleConversation, peutEcrire,
  relanceDisponible, Verdict, verifierMessage,
} from '../regles/messagerie';

const ACTION_MESSAGE = 'marketplace.envoyerMessage';

export interface ChargeMessage {
  cle: string;
  clientCompteId: string;
  proCompteId: string;
  auteur: Acteur;
  texte: string;
  photos: PhotoJointe[];
}

export type ResultatEnvoi = { ok: true; reseau: Resultat } | { ok: false; raison: string; stockagePlein?: boolean };

export const MESSAGE_STOCKAGE_PLEIN =
  "Le téléphone n'a plus de place pour enregistrer ces photos. Retirez une photo ou envoyez le texte seul : rien n'a été envoyé.";

export const MESSAGE_RELANCE =
  'Bonjour, je vous ai écrit sur Servisûr. Pouvez-vous vous connecter pour voir notre discussion ?';

/**
 * Messagerie entre un client et un professionnel (FP14, R16 à R21). Sans serveur dans la maquette :
 * les messages passent d'un rôle à l'autre par le store, et par le réseau simulé (file d'attente, idempotence).
 */
@Injectable({ providedIn: 'root' })
export class Messagerie {
  private readonly mkt = inject(EtatMarketplaceService);
  private readonly comptes = inject(Comptes);
  private readonly com = inject(Communication);
  private readonly horloge = inject(Horloge);
  private readonly reseau = inject(Reseau);

  readonly toutes = computed(() => this.mkt.etat().conversations);

  constructor() {
    this.reseau.enregistrer<ChargeMessage>(ACTION_MESSAGE, (c) => this.creerMessage(c));
  }

  // --- Lecture ------------------------------------------------------------------

  parId(id: string): Conversation | undefined {
    return this.toutes().find((c) => c.id === id);
  }

  duCouple(clientCompteId: string, proCompteId: string): Conversation | undefined {
    return this.parId(idConversation(clientCompteId, proCompteId));
  }

  /** Les deux personnes d'une conversation, même si son premier message attend encore le réseau. */
  coupleDe(id: string): { clientCompteId: string; proCompteId: string } | undefined {
    const c = this.parId(id);
    if (c) return { clientCompteId: c.clientCompteId, proCompteId: c.proCompteId };
    const a = this.reseau
      .fileAttente()
      .filter((x) => x.type === ACTION_MESSAGE)
      .map((x) => x.charge as ChargeMessage)
      .find((x) => idConversation(x.clientCompteId, x.proCompteId) === id);
    return a ? { clientCompteId: a.clientCompteId, proCompteId: a.proCompteId } : undefined;
  }

  /** Côté d'un compte dans une conversation, ou null s'il y est étranger. */
  coteDe(c: Pick<Conversation, 'clientCompteId' | 'proCompteId'>, compteId: string | undefined): Acteur | null {
    if (!compteId) return null;
    if (c.clientCompteId === compteId) return 'client';
    if (c.proCompteId === compteId) return 'pro';
    return null;
  }

  /** Conversations d'un compte, la plus récente d'abord. */
  duCompte(compteId: string): { conversation: Conversation; cote: Acteur; nonLus: number }[] {
    return this.toutes()
      .map((conversation) => ({ conversation, cote: this.coteDe(conversation, compteId) }))
      .filter((x): x is { conversation: Conversation; cote: Acteur } => x.cote !== null)
      .map((x) => ({ ...x, nonLus: nonLus(x.conversation, x.cote) }))
      .sort((a, b) => derniereDate(b.conversation).localeCompare(derniereDate(a.conversation)));
  }

  totalNonLus(compteId: string | undefined): number {
    return compteId ? this.duCompte(compteId).reduce((s, x) => s + x.nonLus, 0) : 0;
  }

  /** Messages écrits hors réseau, pas encore partis (affichés « en attente de réseau »). */
  enAttente(clientCompteId: string, proCompteId: string): ChargeMessage[] {
    return this.reseau
      .fileAttente()
      .filter((a) => a.type === ACTION_MESSAGE)
      .map((a) => a.charge as ChargeMessage)
      .filter((c) => c.clientCompteId === clientCompteId && c.proCompteId === proCompteId);
  }

  compteVerifie(c: Compte | undefined): boolean {
    return peutAgir(c) && !!c?.telephoneConfirme;
  }

  verdictEcriture(clientCompteId: string, proCompteId: string, cote: Acteur): Verdict {
    const moi = this.comptes.parId(cote === 'client' ? clientCompteId : proCompteId);
    const nomAutre = this.comptes.nom(cote === 'client' ? proCompteId : clientCompteId);
    return peutEcrire(this.duCouple(clientCompteId, proCompteId), cote, this.compteVerifie(moi), nomAutre);
  }

  // --- Écriture -----------------------------------------------------------------

  /**
   * Envoie un message. En ligne, il arrive tout de suite ; hors ligne, il attend et part une seule fois
   * au retour du réseau (clé d'idempotence). Les photos sont refusées proprement si le stockage est plein.
   */
  envoyer(clientCompteId: string, proCompteId: string, auteur: Acteur, texte: string, photos: PhotoJointe[], cle: string): ResultatEnvoi {
    const v = this.verdictEcriture(clientCompteId, proCompteId, auteur);
    if (!v.ok) return v;
    const err = verifierMessage(texte, photos);
    if (err) return { ok: false, raison: err };
    if (this.duCouple(clientCompteId, proCompteId)?.messages.some((m) => m.cle === cle)) return { ok: true, reseau: 'envoye' };
    const poids = photos.reduce((s, p) => s + (p.source === 'appareil' ? p.dataUrl.length : 0), 0);
    // Le message est écrit deux fois (file d'attente puis conversation) : on garde de la marge.
    if (poids > 0 && !this.mkt.placeDisponible(poids * 2 + 10_000)) return { ok: false, raison: MESSAGE_STOCKAGE_PLEIN, stockagePlein: true };
    const reseau = this.reseau.executer<ChargeMessage>({
      cle: `message:${cle}`,
      type: ACTION_MESSAGE,
      charge: { cle, clientCompteId, proCompteId, auteur, texte: texte.trim(), photos },
      description: `Message à ${this.comptes.nom(auteur === 'client' ? proCompteId : clientCompteId)}`,
    });
    if (reseau === 'envoye' && !this.duCouple(clientCompteId, proCompteId)?.messages.some((m) => m.cle === cle)) {
      return { ok: false, raison: MESSAGE_STOCKAGE_PLEIN, stockagePlein: true };
    }
    return { ok: true, reseau };
  }

  private creerMessage(c: ChargeMessage): void {
    const existante = this.duCouple(c.clientCompteId, c.proCompteId);
    if (existante?.messages.some((m) => m.cle === c.cle)) return;
    const maintenant = this.horloge.maintenant();
    const destinataire = autre(c.auteur);
    const avaitNonLus = existante ? nonLus(existante, destinataire) > 0 : false;
    const message: MessageConversation = {
      id: this.mkt.id('msg'),
      auteur: c.auteur,
      date: maintenant,
      texte: c.texte || undefined,
      photos: c.photos.length ? c.photos : undefined,
      cle: c.cle,
    };
    const ok = this.mkt.modifierSiPossible((e) => ({ ...e, conversations: upsert(e.conversations, c.clientCompteId, c.proCompteId, maintenant, (conv) => ajouterMessage(conv, message)) }));
    if (!ok || avaitNonLus) return;
    // Une seule notification tant que les messages précédents ne sont pas lus.
    const auteurId = c.auteur === 'client' ? c.clientCompteId : c.proCompteId;
    const destId = c.auteur === 'client' ? c.proCompteId : c.clientCompteId;
    const lien = destinataire === 'pro' ? `/espace-pro/messages/${idConversation(c.clientCompteId, c.proCompteId)}` : `/messages/${idConversation(c.clientCompteId, c.proCompteId)}`;
    this.com.notifier(destId, `Nouveau message de ${this.comptes.nom(auteurId)}.`, lien);
  }

  /** Étape de la demande ou du devis, ajoutée au fil (alimentée par les événements). Crée la conversation au besoin. */
  ajouterEtape(clientCompteId: string, proCompteId: string, etape: EtapeConversation): void {
    const cle = `etape:${etape.nature}:${etape.cible.id}`;
    const maintenant = this.horloge.maintenant();
    const message: MessageConversation = { id: this.mkt.id('msg'), auteur: 'etape', date: maintenant, etape, cle };
    this.mkt.modifier((e) => ({ ...e, conversations: upsert(e.conversations, clientCompteId, proCompteId, maintenant, (conv) => ajouterMessage(conv, message)) }));
  }

  marquerLu(conversationId: string, cote: Acteur): void {
    const c = this.parId(conversationId);
    if (!c || c.lus[cote] === c.messages.length) return;
    this.majConversation(conversationId, (x) => marquerLu(x, cote));
  }

  /** R20 : bloquer l'interlocuteur. Il ne peut plus écrire, et son écran l'explique. */
  bloquer(conversationId: string, compteId: string, bloquer: boolean): string | null {
    const c = this.parId(conversationId);
    const cote = c ? this.coteDe(c, compteId) : null;
    if (!c || !cote) return 'Cette conversation ne vous concerne pas.';
    this.majConversation(conversationId, (x) => ({
      ...x,
      bloquePar: bloquer ? [...new Set([...x.bloquePar, cote])] : x.bloquePar.filter((b) => b !== cote),
    }));
    return null;
  }

  // --- R21 : relance sur WhatsApp ---------------------------------------------------

  relanceAutorisee(compteId: string): boolean {
    return this.mkt.etat().preferencesRelance.find((p) => p.compteId === compteId)?.avantAcceptation ?? false;
  }

  definirRelance(compteId: string, avantAcceptation: boolean): void {
    const date = this.horloge.maintenant();
    this.mkt.modifier((e) => ({
      ...e,
      preferencesRelance: [...e.preferencesRelance.filter((p) => p.compteId !== compteId), { compteId, avantAcceptation, date }],
    }));
  }

  /** Une demande du couple a-t-elle été acceptée ? (le numéro devient alors visible, R2). */
  demandeAcceptee(clientCompteId: string, proCompteId: string): boolean {
    return this.mkt.etat().prestations.some((p) => p.clientCompteId === clientCompteId && p.proCompteId === proCompteId && contactVisible(p));
  }

  verdictRelance(clientCompteId: string, proCompteId: string, cote: Acteur): Verdict {
    const destinataire = cote === 'client' ? proCompteId : clientCompteId;
    const c = this.duCouple(clientCompteId, proCompteId);
    return relanceDisponible({
      demandeAcceptee: this.demandeAcceptee(clientCompteId, proCompteId),
      destinataireAutorise: this.relanceAutorisee(destinataire),
      bloque: !!c?.bloquePar.length,
      nomDestinataire: this.comptes.nom(destinataire),
    });
  }

  /** Prépare l'écran WhatsApp simulé : destinataire, message modifiable, lien vers la conversation. */
  preparerRelance(conversationId: string, compteId: string, adresseBase: string):
    | { ok: true; url: string; message: string; destinataire: { nom: string; telephone: string }; cote: Acteur }
    | { ok: false; raison: string } {
    const c = this.parId(conversationId);
    const cote = c ? this.coteDe(c, compteId) : null;
    if (!c || !cote) return { ok: false, raison: 'Accès refusé : cette conversation ne vous concerne pas.' };
    const v = this.verdictRelance(c.clientCompteId, c.proCompteId, cote);
    if (!v.ok) return v;
    const dest = this.comptes.parId(cote === 'client' ? c.proCompteId : c.clientCompteId);
    const url = `${adresseBase}#/conversation/${c.id}`;
    return { ok: true, url, cote, message: `${MESSAGE_RELANCE}\n${url}`, destinataire: { nom: dest?.nom ?? '', telephone: dest?.telephone ?? '' } };
  }

  /** WhatsApp simulé : rien ne part, le message est déposé dans la boîte d'envoi de la démo. */
  envoyerRelance(conversationId: string, compteId: string, message: string): string | null {
    const p = this.preparerRelance(conversationId, compteId, '');
    if (!p.ok) return p.raison;
    if (!message.trim()) return 'Le message est vide.';
    this.com.envoyer({ canal: 'whatsapp', de: this.comptes.parId(compteId)?.telephone, a: p.destinataire.telephone, objet: 'Relance WhatsApp depuis Servisûr', corps: message.trim() });
    return null;
  }

  // --- Administration (R20) -------------------------------------------------------

  /** L'administrateur ne lit une conversation que si elle est signalée. Il n'a aucune liste des conversations. */
  pourAdmin(conversationId: string): Conversation | undefined {
    return adminPeutLire(conversationId, this.mkt.etat().signalements) ? this.parId(conversationId) : undefined;
  }

  private majConversation(id: string, fn: (c: Conversation) => Conversation): void {
    this.mkt.modifier((e) => ({ ...e, conversations: e.conversations.map((c) => (c.id === id ? fn(c) : c)) }));
  }
}

function derniereDate(c: Conversation): string {
  return c.messages[c.messages.length - 1]?.date ?? c.creeLe;
}

/** Applique fn à la conversation du couple, en la créant si elle n'existe pas (R16 : une seule par couple). */
function upsert(liste: Conversation[], clientCompteId: string, proCompteId: string, maintenant: string, fn: (c: Conversation) => Conversation): Conversation[] {
  const id = idConversation(clientCompteId, proCompteId);
  const existante = liste.find((c) => c.id === id);
  if (existante) return liste.map((c) => (c.id === id ? fn(c) : c));
  return [...liste, fn(nouvelleConversation(clientCompteId, proCompteId, maintenant))];
}
