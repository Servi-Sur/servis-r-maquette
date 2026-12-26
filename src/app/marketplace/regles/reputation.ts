import { Compte } from '../../socle/socle.modeles';
import { Avis, Prestation, ProfilPro } from '../modeles';

export interface Reputation {
  /** Note moyenne arrondie au dixième, null s'il n'y a aucun avis. */
  note: number | null;
  nbAvis: number;
  nbConfirmees: number;
}

/**
 * R4 : seules les prestations confirmées par le client comptent.
 * Un avis n'est pris en compte que s'il porte sur une prestation confirmée et n'a pas été retiré.
 */
export function calculerReputation(proCompteId: string, prestations: readonly Prestation[], avis: readonly Avis[]): Reputation {
  const confirmees = new Set(
    prestations.filter((p) => p.proCompteId === proCompteId && p.statut === 'confirmee').map((p) => p.id),
  );
  const retenus = avis.filter((a) => a.proCompteId === proCompteId && !a.retire && confirmees.has(a.prestationId));
  const note = retenus.length ? Math.round((retenus.reduce((s, a) => s + a.note, 0) / retenus.length) * 10) / 10 : null;
  return { note, nbAvis: retenus.length, nbConfirmees: confirmees.size };
}

export type RefusAvis = 'non_confirmee' | 'deja_note' | 'pas_votre_prestation' | 'note_invalide';

/** FP6, R5 : un avis par prestation confirmée, par le client de cette prestation, note de 1 à 5. */
export function verifierAvis(
  prestation: Prestation | undefined,
  avis: readonly Avis[],
  clientCompteId: string,
  note: number,
): { ok: true } | { ok: false; raison: RefusAvis } {
  if (!prestation || prestation.clientCompteId !== clientCompteId) return { ok: false, raison: 'pas_votre_prestation' };
  if (prestation.statut !== 'confirmee') return { ok: false, raison: 'non_confirmee' };
  if (avis.some((a) => a.prestationId === prestation.id)) return { ok: false, raison: 'deja_note' };
  if (!Number.isInteger(note) || note < 1 || note > 5) return { ok: false, raison: 'note_invalide' };
  return { ok: true };
}

/** R6 : badge « vérifié » = numéro confirmé par WhatsApp ET dossier validé. */
/** R6, FP11 : le badge vient du dossier validé par l'administrateur (le numéro est déjà vérifié par code, R1). */
export function estVerifie(profil: Pick<ProfilPro, 'dossier'>): boolean {
  return profil.dossier.statut === 'valide';
}
