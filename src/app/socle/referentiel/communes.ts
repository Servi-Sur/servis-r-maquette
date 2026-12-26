/**
 * Les 24 communes de Kinshasa et leurs voisinages (frontière terrestre commune).
 *
 * Sources : articles Wikipédia (fr et en) des communes, consultés en décembre 2026.
 * Les paires marquées « à confirmer » ne figurent dans aucune de ces sources ;
 * elles sont plausibles d'après la carte mais doivent être vérifiées.
 * Le voisinage est symétrique : il suffit de déclarer chaque paire une fois.
 */
export const COMMUNES = [
  'Bandalungwa', 'Barumbu', 'Bumbu', 'Gombe', 'Kalamu', 'Kasa-Vubu',
  'Kimbanseke', 'Kinshasa', 'Kintambo', 'Kisenso', 'Lemba', 'Limete',
  'Lingwala', 'Makala', 'Maluku', 'Masina', 'Matete', 'Mont-Ngafula',
  'Ndjili', 'Ngaba', 'Ngaliema', 'Ngiri-Ngiri', 'Nsele', 'Selembao',
] as const;

export type Commune = (typeof COMMUNES)[number];

type Paire = readonly [Commune, Commune];

/** Paires attestées par au moins une source. */
export const VOISINAGES_SOURCES: readonly Paire[] = [
  ['Bandalungwa', 'Gombe'], ['Bandalungwa', 'Selembao'], ['Bandalungwa', 'Ngiri-Ngiri'],
  ['Bandalungwa', 'Kasa-Vubu'], ['Bandalungwa', 'Lingwala'], ['Bandalungwa', 'Ngaliema'],
  ['Bandalungwa', 'Kintambo'],
  ['Barumbu', 'Gombe'], ['Barumbu', 'Kalamu'], ['Barumbu', 'Limete'], ['Barumbu', 'Kinshasa'],
  ['Bumbu', 'Ngiri-Ngiri'], ['Bumbu', 'Makala'], ['Bumbu', 'Selembao'],
  ['Gombe', 'Kinshasa'], ['Gombe', 'Ngaliema'],
  ['Kalamu', 'Ngiri-Ngiri'], ['Kalamu', 'Kinshasa'], ['Kalamu', 'Makala'],
  ['Kasa-Vubu', 'Ngiri-Ngiri'], ['Kasa-Vubu', 'Kinshasa'],
  ['Kimbanseke', 'Ndjili'],
  ['Kinshasa', 'Lingwala'],
  ['Kintambo', 'Ngaliema'],
  ['Kisenso', 'Lemba'], ['Kisenso', 'Matete'], ['Kisenso', 'Mont-Ngafula'],
  ['Lemba', 'Limete'], ['Lemba', 'Ngaba'], ['Lemba', 'Makala'], ['Lemba', 'Mont-Ngafula'],
  ['Lemba', 'Matete'],
  ['Limete', 'Matete'], ['Limete', 'Ngaba'],
  ['Makala', 'Ngiri-Ngiri'], ['Makala', 'Ngaba'], ['Makala', 'Mont-Ngafula'], ['Makala', 'Selembao'],
  ['Maluku', 'Nsele'],
  ['Masina', 'Ndjili'],
  ['Matete', 'Ndjili'],
  ['Mont-Ngafula', 'Selembao'], ['Mont-Ngafula', 'Ngaliema'],
  ['Ngaliema', 'Selembao'],
];

/** Paires plausibles mais non trouvées dans les sources : à confirmer. */
export const VOISINAGES_A_CONFIRMER: readonly Paire[] = [
  ['Gombe', 'Lingwala'], ['Gombe', 'Kintambo'], ['Kasa-Vubu', 'Kalamu'], ['Kasa-Vubu', 'Lingwala'],
  ['Kalamu', 'Limete'], ['Limete', 'Masina'], ['Masina', 'Nsele'], ['Masina', 'Kimbanseke'],
  ['Kimbanseke', 'Nsele'], ['Kimbanseke', 'Kisenso'], ['Kimbanseke', 'Mont-Ngafula'],
];

function construireTable(paires: readonly Paire[]): ReadonlyMap<Commune, ReadonlySet<Commune>> {
  const table = new Map<Commune, Set<Commune>>(COMMUNES.map((c) => [c, new Set<Commune>()]));
  for (const [a, b] of paires) {
    table.get(a)!.add(b);
    table.get(b)!.add(a);
  }
  return table;
}

const TABLE = construireTable([...VOISINAGES_SOURCES, ...VOISINAGES_A_CONFIRMER]);

export function voisines(commune: Commune): ReadonlySet<Commune> {
  return TABLE.get(commune) ?? new Set();
}

export function sontVoisines(a: Commune, b: Commune): boolean {
  return voisines(a).has(b);
}

export function estCommune(valeur: string): valeur is Commune {
  return (COMMUNES as readonly string[]).includes(valeur);
}
