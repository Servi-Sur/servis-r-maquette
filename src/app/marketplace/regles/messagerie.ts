import { Horodatage } from '../../socle/temps';
import { Acteur, Conversation, EtapeConversation, MessageConversation, NatureEtape, PhotoJointe, Signalement } from '../modeles';

/** Limites de la messagerie : les photos sont gardées dans le navigateur, dont la place est limitée. */
export const PHOTOS_MAX_PAR_MESSAGE = 4;
/** Taille visée d'une photo après compression. */
export const PHOTO_OCTETS_MAX = 250_000;
/** Fichier refusé avant même la compression. */
export const FICHIER_OCTETS_MAX = 15_000_000;
export const TEXTE_MAX = 1000;

/** Illustrations fournies pour la démo (aucune photo réelle). */
export const PHOTOS_EXEMPLE = [
  { nom: 'fuite-eau', libelle: "Fuite d'eau sous un évier" },
  { nom: 'prise-abimee', libelle: 'Prise électrique abîmée' },
  { nom: 'porte-abimee', libelle: 'Porte qui ferme mal' },
] as const;

export function libellePhoto(p: PhotoJointe): string {
  if (p.source === 'appareil') return 'Photo jointe';
  return PHOTOS_EXEMPLE.find((x) => x.nom === p.nom)?.libelle ?? 'Illustration';
}

/** R16 : une seule conversation par couple client-professionnel ; l'identifiant en découle. */
export function idConversation(clientCompteId: string, proCompteId: string): string {
  return `conv-${clientCompteId}-${proCompteId}`;
}

export function autre(cote: Acteur): Acteur {
  return cote === 'client' ? 'pro' : 'client';
}

export function verifierMessage(texte: string, photos: readonly PhotoJointe[]): string | null {
  if (!texte.trim() && photos.length === 0) return 'Écrivez un message ou joignez une photo.';
  if (texte.length > TEXTE_MAX) return `Message trop long : ${TEXTE_MAX} caractères au maximum.`;
  if (photos.length > PHOTOS_MAX_PAR_MESSAGE) return `${PHOTOS_MAX_PAR_MESSAGE} photos au maximum par message.`;
  if (photos.some((p) => p.source === 'appareil' && p.octets > PHOTO_OCTETS_MAX)) return 'Une photo est trop lourde, même compressée.';
  return null;
}

/** Fichier choisi par l'utilisateur : refusé s'il n'est pas une image ou s'il est démesuré. */
export function verifierFichier(f: { type: string; size: number }, dejaJointes: number): string | null {
  if (dejaJointes >= PHOTOS_MAX_PAR_MESSAGE) return `${PHOTOS_MAX_PAR_MESSAGE} photos au maximum par message.`;
  if (!f.type.startsWith('image/')) return 'Seules les photos sont acceptées.';
  if (f.size > FICHIER_OCTETS_MAX) return 'Photo trop lourde (15 Mo au maximum).';
  return null;
}

/** R20 : on ajoute, on ne modifie ni ne supprime. Idempotent par clé. */
export function ajouterMessage(c: Conversation, m: MessageConversation): Conversation {
  if (c.messages.some((x) => x.cle === m.cle)) return c;
  // L'auteur a vu tout le fil au moment d'écrire.
  const lus = m.auteur === 'etape' ? c.lus : { ...c.lus, [m.auteur]: c.messages.length + 1 };
  return { ...c, messages: [...c.messages, m], lus };
}

export function nouvelleConversation(clientCompteId: string, proCompteId: string, maintenant: Horodatage): Conversation {
  return {
    id: idConversation(clientCompteId, proCompteId),
    clientCompteId,
    proCompteId,
    creeLe: maintenant,
    messages: [],
    lus: { client: 0, pro: 0 },
    bloquePar: [],
  };
}

/** Messages de l'autre personne que je n'ai pas encore vus (les étapes ne comptent pas). */
export function nonLus(c: Conversation, cote: Acteur): number {
  return c.messages.slice(c.lus[cote]).filter((m) => m.auteur === autre(cote)).length;
}

/** État d'un message que j'ai envoyé : lu dès que l'autre a ouvert le fil après lui. */
export function estLu(c: Conversation, index: number): boolean {
  const m = c.messages[index];
  if (!m || m.auteur === 'etape') return false;
  return c.lus[autre(m.auteur)] > index;
}

export function marquerLu(c: Conversation, cote: Acteur): Conversation {
  return c.lus[cote] === c.messages.length ? c : { ...c, lus: { ...c.lus, [cote]: c.messages.length } };
}

export type Verdict = { ok: true } | { ok: false; raison: string };

/** R16 et R20 : compte vérifié (numéro confirmé par code) et aucun blocage. */
export function peutEcrire(c: Pick<Conversation, 'bloquePar'> | undefined, cote: Acteur, compteVerifie: boolean, nomAutre: string): Verdict {
  if (!compteVerifie) return { ok: false, raison: 'Il faut un compte vérifié pour écrire : confirmez votre numéro par le code reçu par SMS.' };
  if (c?.bloquePar.includes(autre(cote))) return { ok: false, raison: `${nomAutre} ne souhaite plus recevoir vos messages. Vous ne pouvez plus lui écrire ici.` };
  if (c?.bloquePar.includes(cote)) return { ok: false, raison: `Vous avez bloqué ${nomAutre}. Débloquez cette personne pour lui écrire à nouveau.` };
  return { ok: true };
}

/**
 * R21 : « Relancer sur WhatsApp » est disponible après l'acceptation d'une demande,
 * ou avant si le destinataire l'a autorisé dans son profil. Jamais si l'un a bloqué l'autre.
 */
export function relanceDisponible(p: { demandeAcceptee: boolean; destinataireAutorise: boolean; bloque: boolean; nomDestinataire: string }): Verdict {
  if (p.bloque) return { ok: false, raison: 'Indisponible : cette conversation est bloquée.' };
  if (p.demandeAcceptee || p.destinataireAutorise) return { ok: true };
  return { ok: false, raison: `Disponible après l'acceptation d'une demande, car ${p.nomDestinataire} n'a pas autorisé la relance avant.` };
}

/** R20 : l'administrateur ne lit une conversation que si elle est signalée. */
export function adminPeutLire(conversationId: string, signalements: readonly Signalement[]): boolean {
  return signalements.some((s) => s.cible.type === 'conversation' && s.cible.id === conversationId);
}

/** Photos jointes par le client dans la conversation : la demande propose de les reprendre. */
export function photosDuClient(c: Conversation | undefined): PhotoJointe[] {
  return (c?.messages ?? []).filter((m) => m.auteur === 'client').flatMap((m) => m.photos ?? []);
}

export function dernierMessage(c: Conversation): MessageConversation | undefined {
  return c.messages[c.messages.length - 1];
}

const TEXTES_ETAPE: Record<NatureEtape, string> = {
  demande_envoyee: 'Demande envoyée',
  demande_acceptee: 'Demande acceptée : le professionnel prend la demande et la date',
  demande_refusee: 'Demande refusée',
  demande_annulee: 'Demande annulée',
  devis_envoye: 'Devis envoyé',
  modification_demandee: 'Modification du devis demandée',
  devis_accepte: 'Devis accepté : accord sur le prix',
  devis_refuse: 'Devis refusé',
  prestation_confirmee: 'Prestation confirmée',
};

export function texteEtape(e: EtapeConversation): string {
  return `${TEXTES_ETAPE[e.nature]} · ${e.detail}`;
}

/** Aperçu d'une ligne dans la liste des conversations. */
export function apercuMessage(m: MessageConversation | undefined, cote: Acteur): string {
  if (!m) return 'Aucun message pour le moment.';
  if (m.etape) return texteEtape(m.etape);
  const prefixe = m.auteur === cote ? 'Vous : ' : '';
  const photos = m.photos?.length ? (m.photos.length > 1 ? `${m.photos.length} photos` : 'Photo') : '';
  const texte = m.texte?.trim() ?? '';
  return prefixe + (texte ? (texte.length > 80 ? `${texte.slice(0, 79)}…` : texte) : photos);
}
