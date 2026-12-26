import { Horodatage } from '../../socle/temps';
import { Acteur, Prestation, StatutPrestation } from '../modeles';

/**
 * Cycle de vie d'une prestation (cahier des charges, section 5) :
 *   envoyee  -> acceptee | refusee  (pro)
 *   envoyee  -> annulee             (client)
 *   acceptee -> annulee             (pro ou client)
 *   acceptee -> realisee            (pro)
 *   realisee -> confirmee           (client)
 *   acceptee -> confirmee           (client, une fois la date prévue passée)
 * Toute autre transition est refusée.
 */
interface Regle {
  de: StatutPrestation;
  vers: StatutPrestation;
  acteurs: readonly Acteur[];
  apresDatePrevue?: boolean;
}

export const TRANSITIONS: readonly Regle[] = [
  { de: 'envoyee', vers: 'acceptee', acteurs: ['pro'] },
  { de: 'envoyee', vers: 'refusee', acteurs: ['pro'] },
  { de: 'envoyee', vers: 'annulee', acteurs: ['client'] },
  { de: 'acceptee', vers: 'annulee', acteurs: ['pro', 'client'] },
  { de: 'acceptee', vers: 'realisee', acteurs: ['pro'] },
  { de: 'realisee', vers: 'confirmee', acteurs: ['client'] },
  { de: 'acceptee', vers: 'confirmee', acteurs: ['client'], apresDatePrevue: true },
];

export type Verdict = { ok: true } | { ok: false; raison: string };

export function verifierTransition(
  p: Pick<Prestation, 'statut' | 'datePrevue'>,
  vers: StatutPrestation,
  acteur: Acteur,
  maintenant: Horodatage,
): Verdict {
  const regle = TRANSITIONS.find((r) => r.de === p.statut && r.vers === vers);
  if (!regle) return { ok: false, raison: `Passage de « ${LIBELLES_STATUT[p.statut]} » à « ${LIBELLES_STATUT[vers]} » impossible.` };
  if (!regle.acteurs.includes(acteur)) {
    return { ok: false, raison: `Seul le ${regle.acteurs[0] === 'pro' ? 'professionnel' : 'client'} peut faire cette action.` };
  }
  if (regle.apresDatePrevue && maintenant < p.datePrevue) {
    return { ok: false, raison: 'La date prévue n\'est pas encore passée : attendez que le professionnel déclare la prestation réalisée.' };
  }
  return { ok: true };
}

export class TransitionInterdite extends Error {
  constructor(raison: string) {
    super(raison);
    this.name = 'TransitionInterdite';
  }
}

/** Applique une transition ou lève TransitionInterdite. Fonction pure. */
export function appliquerTransition(p: Prestation, vers: StatutPrestation, acteur: Acteur, maintenant: Horodatage): Prestation {
  const v = verifierTransition(p, vers, acteur, maintenant);
  if (!v.ok) throw new TransitionInterdite(v.raison);
  return { ...p, statut: vers, historique: [...p.historique, { statut: vers, date: maintenant, par: acteur }] };
}

export function actionsPossibles(p: Prestation, acteur: Acteur, maintenant: Horodatage): StatutPrestation[] {
  return TRANSITIONS.filter((r) => r.de === p.statut && verifierTransition(p, r.vers, acteur, maintenant).ok).map((r) => r.vers);
}

export const LIBELLES_STATUT: Record<StatutPrestation, string> = {
  envoyee: 'Envoyée',
  acceptee: 'Acceptée',
  refusee: 'Refusée',
  annulee: 'Annulée',
  realisee: 'Réalisée',
  confirmee: 'Confirmée',
};

/** Le numéro du professionnel n'est visible qu'une fois la demande acceptée (R2). */
export function contactVisible(p: Pick<Prestation, 'statut' | 'historique'>): boolean {
  if (p.statut === 'acceptee' || p.statut === 'realisee' || p.statut === 'confirmee') return true;
  return p.statut === 'annulee' && p.historique.some((e) => e.statut === 'acceptee');
}
