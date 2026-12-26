import { estCommune } from '../referentiel/communes';
import { normaliserTelephone, telephoneValide } from '../referentiel/telephone';
import { Compte, Role } from '../socle.modeles';

export const TEXTE_CONSENTEMENT =
  "J'accepte que Servisûr enregistre mon nom, mon téléphone, ma commune et mon e-mail pour faire fonctionner mon compte. Je peux retirer ce consentement à tout moment.";

export interface SaisieInscription {
  role: Exclude<Role, 'admin'>;
  nom: string;
  telephone: string;
  commune: string;
  email: string;
  consentement: boolean;
}

export type ErreursInscription = Partial<Record<keyof SaisieInscription, string>>;

/** R1 : un numéro de téléphone correspond à un seul compte (les comptes supprimés libèrent le numéro). */
export function compteParTelephone(comptes: readonly Compte[], telephone: string): Compte | undefined {
  const t = normaliserTelephone(telephone);
  return comptes.find((c) => c.telephone === t && c.statut !== 'supprime');
}

export function verifierInscription(comptes: readonly Compte[], s: SaisieInscription): ErreursInscription {
  const erreurs: ErreursInscription = {};
  if (s.nom.trim().length < 2) erreurs.nom = 'Indiquez votre nom.';
  if (!telephoneValide(s.telephone)) erreurs.telephone = 'Numéro attendu : +243 suivi de 9 chiffres.';
  else if (compteParTelephone(comptes, s.telephone)) erreurs.telephone = 'Ce numéro a déjà un compte. Un numéro ne peut avoir qu\'un seul compte.';
  if (!estCommune(s.commune)) erreurs.commune = 'Choisissez votre commune.';
  if (s.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email.trim())) erreurs.email = 'Adresse e-mail invalide.';
  if (!s.consentement) erreurs.consentement = 'Votre accord est nécessaire pour créer un compte.';
  return erreurs;
}

/** Code d'activation à 6 chiffres, dérivé d'une graine (déterministe pour la démo). */
export function genererCode(graine: number): string {
  let x = (graine * 2654435761) % 4294967296;
  x = (x ^ (x >>> 13)) * 1274126177 % 4294967296;
  return String(100000 + (Math.abs(x) % 900000));
}

/** Un compte peut agir s'il est actif et si son consentement n'est pas retiré. */
export function peutAgir(c: Compte | undefined): boolean {
  return !!c && c.statut === 'actif' && c.consentement.donne;
}
