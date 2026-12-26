import { Devise } from '../evenements';

/** Montant avec sa devise (R12). Les francs congolais sans décimales, les dollars avec deux. */
export function formatMontant(montant: number, devise: Devise): string {
  const decimales = devise === 'USD' ? 2 : 0;
  const texte = montant
    .toLocaleString('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales })
    .replace(/\u202f|\u00a0/g, ' ');
  return `${texte} ${devise === 'USD' ? 'USD' : 'FC'}`;
}
