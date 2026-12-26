import { Devise } from '../../socle/evenements';
import { moisDe } from '../../socle/temps';
import { Facture } from '../modeles';

export interface LigneRevenus {
  mois: string;
  facture: number;
  encaisse: number;
}

/**
 * FP9, R12 : montants facturés (par mois d'émission) et encaissés (par mois d'encaissement),
 * calculés séparément pour chaque devise. CDF et USD ne sont jamais additionnés.
 */
export function revenusParMois(factures: readonly Facture[], devise: Devise): LigneRevenus[] {
  const parMois = new Map<string, LigneRevenus>();
  const ligne = (mois: string) => {
    let l = parMois.get(mois);
    if (!l) {
      l = { mois, facture: 0, encaisse: 0 };
      parMois.set(mois, l);
    }
    return l;
  };
  for (const f of factures) {
    if (f.devise !== devise) continue;
    ligne(moisDe(f.emiseLe)).facture += f.total;
    if (f.encaisseLe) ligne(moisDe(f.encaisseLe)).encaisse += f.total;
  }
  return [...parMois.values()].sort((a, b) => b.mois.localeCompare(a.mois));
}

export function totauxParDevise(factures: readonly Facture[]): Record<Devise, { facture: number; encaisse: number; aEncaisser: number }> {
  const res = {
    CDF: { facture: 0, encaisse: 0, aEncaisser: 0 },
    USD: { facture: 0, encaisse: 0, aEncaisser: 0 },
  };
  for (const f of factures) {
    const t = res[f.devise];
    t.facture += f.total;
    if (f.encaisseLe) t.encaisse += f.total;
    else t.aEncaisser += f.total;
  }
  return res;
}
