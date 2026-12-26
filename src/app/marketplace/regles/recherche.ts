import { Commune, sontVoisines } from '../../socle/referentiel/communes';
import { Metier } from '../modeles';

export type Proximite = 'meme_commune' | 'voisine' | 'autre';

const RANG: Record<Proximite, number> = { meme_commune: 0, voisine: 1, autre: 2 };

export const LIBELLES_PROXIMITE: Record<Proximite, string> = {
  meme_commune: 'Dans votre commune',
  voisine: 'Commune voisine',
  autre: 'Autre commune',
};

/**
 * Proximité sans GPS ni carte (FA5, FA6) : la commune du professionnel ou l'une de ses zones
 * d'intervention compte comme « même commune » ; une commune voisine vient ensuite.
 */
export function proximite(communeClient: Commune, pro: { commune: Commune; zones: readonly Commune[] }): Proximite {
  if (pro.commune === communeClient || pro.zones.includes(communeClient)) return 'meme_commune';
  if (sontVoisines(pro.commune, communeClient)) return 'voisine';
  return 'autre';
}

export interface Candidat {
  compteId: string;
  metiers: readonly Metier[];
  commune: Commune;
  zones: readonly Commune[];
  verifie: boolean;
  note: number | null;
  nbConfirmees: number;
}

/**
 * FP1 : filtre par métier, tri par proximité, puis badge vérifié, puis note,
 * puis nombre de prestations confirmées.
 */
export function rechercher<T extends Candidat>(candidats: readonly T[], metier: Metier | null, commune: Commune | null): (T & { proximite: Proximite })[] {
  return candidats
    .filter((c) => !metier || c.metiers.includes(metier))
    .map((c) => ({ ...c, proximite: commune ? proximite(commune, c) : ('autre' as Proximite) }))
    .sort(
      (a, b) =>
        RANG[a.proximite] - RANG[b.proximite] ||
        Number(b.verifie) - Number(a.verifie) ||
        (b.note ?? 0) - (a.note ?? 0) ||
        b.nbConfirmees - a.nbConfirmees ||
        a.compteId.localeCompare(b.compteId),
    );
}
