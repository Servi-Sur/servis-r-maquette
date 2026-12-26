import { Devise, LigneDocument } from '../../socle/evenements';
import { Horodatage } from '../../socle/temps';
import { Devis, Facture, ParametresPro, StatutDevis } from '../modeles';

export function totalLignes(lignes: readonly LigneDocument[]): number {
  return Math.round(lignes.reduce((s, l) => s + l.quantite * l.prixUnitaire, 0) * 100) / 100;
}

export function formatMontant(montant: number, devise: Devise): string {
  const decimales = devise === 'USD' ? 2 : 0;
  const texte = montant.toLocaleString('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).replace(/\u202f|\u00a0/g, ' ');
  return `${texte} ${devise === 'USD' ? 'USD' : 'FC'}`;
}

/**
 * R11 : numéro automatique propre à chaque professionnel, par type et par année.
 * Renvoie le numéro et les paramètres mis à jour.
 */
export function prochainNumero(
  params: ParametresPro,
  type: 'D' | 'F',
  maintenant: Horodatage,
): { numero: string; params: ParametresPro } {
  const annee = maintenant.slice(0, 4);
  const cle = `${type}-${annee}`;
  const n = (params.compteurs[cle] ?? 0) + 1;
  return {
    numero: `${cle}-${String(n).padStart(4, '0')}`,
    params: { ...params, compteurs: { ...params.compteurs, [cle]: n } },
  };
}

export function verifierLignes(lignes: readonly LigneDocument[]): string | null {
  if (!lignes.length) return 'Ajoutez au moins une ligne.';
  for (const l of lignes) {
    if (!l.libelle.trim()) return 'Chaque ligne doit avoir un libellé.';
    if (!(l.quantite > 0)) return 'La quantité doit être supérieure à zéro.';
    if (!(l.prixUnitaire >= 0)) return 'Le prix ne peut pas être négatif.';
  }
  return null;
}

const TRANSITIONS_DEVIS: Record<StatutDevis, StatutDevis[]> = {
  brouillon: ['envoye'],
  envoye: ['accepte', 'refuse'],
  accepte: [],
  refuse: [],
};

export function devisPeutPasser(de: StatutDevis, vers: StatutDevis): boolean {
  return TRANSITIONS_DEVIS[de].includes(vers);
}

/** Seul un brouillon se modifie. */
export function devisModifiable(d: Pick<Devis, 'statut'>): boolean {
  return d.statut === 'brouillon';
}

/**
 * R10 : un devis accepté devient une facture sans ressaisie (lignes, devise et client repris).
 * Une facture est créée émise : elle ne se modifie plus.
 */
export function devisVersFacture(
  devis: Devis,
  id: string,
  numero: string,
  maintenant: Horodatage,
  emetteur: Facture['emetteur'],
  client: Facture['client'],
): Facture {
  if (devis.statut !== 'accepte') throw new Error('Seul un devis accepté peut devenir une facture.');
  if (devis.factureId) throw new Error('Ce devis a déjà sa facture.');
  return {
    id,
    proCompteId: devis.proCompteId,
    numero,
    ficheId: devis.ficheId,
    devisId: devis.id,
    objet: devis.objet,
    lignes: devis.lignes.map((l) => ({ ...l })),
    devise: devis.devise,
    total: totalLignes(devis.lignes),
    emiseLe: maintenant,
    emetteur: { ...emetteur, immatriculation: emetteur.immatriculation?.trim() || undefined },
    client: { ...client },
  };
}

/** R10 : seule la déclaration d'encaissement peut encore être ajoutée, une seule fois (R13). */
export function encaisser(f: Facture, maintenant: Horodatage): Facture {
  if (f.encaisseLe) throw new Error('Encaissement déjà déclaré.');
  return { ...f, encaisseLe: maintenant };
}
