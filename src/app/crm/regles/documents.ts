import { Devise, LigneDocument } from '../../socle/evenements';
import { Horodatage } from '../../socle/temps';
export { formatMontant } from '../../socle/referentiel/montant';
import { Devis, Facture, ParametresPro, StatutDevis } from '../modeles';

export function totalLignes(lignes: readonly LigneDocument[]): number {
  return Math.round(lignes.reduce((s, l) => s + l.quantite * l.prixUnitaire, 0) * 100) / 100;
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
  envoye: ['accepte', 'refuse', 'modification_demandee'],
  accepte: [],
  refuse: [],
  // Version remplacée : plus aucune réponse possible, elle reste seulement consultable (R19).
  modification_demandee: [],
};

/** Commentaire obligatoire pour demander une modification (R19). */
export const COMMENTAIRE_MIN = 5;

export function verifierCommentaireModification(commentaire: string): string | null {
  return commentaire.trim().length >= COMMENTAIRE_MIN ? null : 'Expliquez ce qu\'il faut modifier (quelques mots au moins).';
}

export function versionDe(d: Pick<Devis, 'version'>): number {
  return d.version ?? 1;
}

/** Seule la version envoyée et non remplacée peut être acceptée, refusée ou modifiée (R19). */
export function devisAttendReponse(d: Pick<Devis, 'statut' | 'remplacePar'>): boolean {
  return d.statut === 'envoye' && !d.remplacePar;
}

/** On ne crée une nouvelle version qu'après une demande de modification, une seule fois. */
export function peutCreerVersion(d: Pick<Devis, 'statut' | 'remplacePar'>): boolean {
  return d.statut === 'modification_demandee' && !d.remplacePar;
}

/**
 * R19 : nouvelle version d'un devis dont le client a demandé la modification. Brouillon repris
 * de l'ancienne (même numéro, version + 1) ; l'ancienne reste consultable et ne peut plus être acceptée.
 */
export function nouvelleVersion(ancienne: Devis, id: string, maintenant: Horodatage): { ancienne: Devis; nouvelle: Devis } {
  if (!peutCreerVersion(ancienne)) throw new Error('Une nouvelle version suit une demande de modification.');
  const nouvelle: Devis = {
    id,
    proCompteId: ancienne.proCompteId,
    numero: ancienne.numero,
    ficheId: ancienne.ficheId,
    objet: ancienne.objet,
    lignes: ancienne.lignes.map((l) => ({ ...l })),
    devise: ancienne.devise,
    statut: 'brouillon',
    creeLe: maintenant,
    version: versionDe(ancienne) + 1,
    remplaceId: ancienne.id,
  };
  return { ancienne: { ...ancienne, remplacePar: id }, nouvelle };
}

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
