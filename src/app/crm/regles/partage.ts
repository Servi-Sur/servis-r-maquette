import { Devise } from '../../socle/evenements';
import { ajouterJours, Horodatage } from '../../socle/temps';
import { LienPartage } from '../modeles';
import { formatMontant } from './documents';

/** Durée de validité d'un lien de partage. Les documents disent « temporaire » sans durée : choix de la maquette. */
export const DUREE_LIEN_JOURS = 7;

/** Jeton non devinable à partir d'une graine (la démo reste reproductible). */
export function creerJeton(graine: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (const c of graine) {
    h1 = Math.imul(h1 ^ c.charCodeAt(0), 16777619) >>> 0;
    h2 = Math.imul(h2 + c.charCodeAt(0), 2246822519) >>> 0;
  }
  return (h1.toString(36) + h2.toString(36)).padEnd(12, '0').slice(0, 12);
}

export function nouveauLien(
  type: LienPartage['type'], documentId: string, proCompteId: string, maintenant: Horodatage, graine: string,
): LienPartage {
  return { jeton: creerJeton(`${graine}:${type}:${documentId}:${maintenant}`), type, documentId, proCompteId, creeLe: maintenant, expireLe: ajouterJours(maintenant, DUREE_LIEN_JOURS) };
}

export function lienValide(l: LienPartage, maintenant: Horodatage): boolean {
  return maintenant <= l.expireLe;
}

/** Un lien encore valide pour ce document est réutilisé : pas de lien en double. */
export function lienReutilisable(liens: readonly LienPartage[], type: LienPartage['type'], documentId: string, maintenant: Horodatage): LienPartage | undefined {
  return liens.find((l) => l.type === type && l.documentId === documentId && lienValide(l, maintenant));
}

export interface DonneesMessage {
  type: LienPartage['type'];
  numero: string;
  total: number;
  devise: Devise;
  clientNom: string;
  proNom: string;
  url: string;
}

/** Message prérempli : nom du client, numéro, montant et devise, lien. Le professionnel le relit avant d'envoyer. */
export function messagePrerempli(d: DonneesMessage): string {
  const doc = d.type === 'devis' ? 'votre devis' : 'votre facture';
  return `Bonjour ${d.clientNom}, voici ${doc} ${d.numero} d'un montant de ${formatMontant(d.total, d.devise)}.\nVous pouvez le consulter ici : ${d.url}\n${d.proNom}`;
}

export interface ApercuLien {
  titre: string;
  sousTitre: string;
  domaine: string;
}

/** Aperçu du lien dans WhatsApp : logo, type de document, nom du professionnel. Jamais le montant ni le client. */
export function apercuLien(type: LienPartage['type'], proNom: string, domaine: string): ApercuLien {
  return { titre: type === 'devis' ? 'Devis' : 'Facture', sousTitre: `${proNom} · Servisûr Pro`, domaine };
}
