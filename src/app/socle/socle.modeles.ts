import { Commune } from './referentiel/communes';
import { Horodatage } from './temps';

export type Role = 'client' | 'pro' | 'admin';

export type StatutCompte = 'a_activer' | 'actif' | 'suspendu' | 'supprime';

export interface Consentement {
  donne: boolean;
  /** Preuve : date et libellé exact accepté. */
  date: Horodatage;
  texte: string;
  retireLe?: Horodatage;
}

export interface Compte {
  id: string;
  role: Role;
  nom: string;
  telephone: string;
  commune: Commune;
  email?: string;
  statut: StatutCompte;
  /** Activation faite par e-mail (code saisi). */
  emailConfirme: boolean;
  /** Numéro confirmé par l'envoi du code depuis WhatsApp (R1, R6). */
  telephoneConfirme: boolean;
  codeActivation?: string;
  consentement: Consentement;
  creeLe: Horodatage;
}

export type Canal = 'email' | 'whatsapp';

export interface MessageSimule {
  id: string;
  canal: Canal;
  /** sortant : Servisûr envoie ; entrant : l'utilisateur écrit à Servisûr. */
  sens: 'sortant' | 'entrant';
  de: string;
  a: string;
  objet: string;
  corps: string;
  date: Horodatage;
}

export interface Notification {
  id: string;
  compteId: string;
  texte: string;
  lien?: string;
  date: Horodatage;
  lue: boolean;
}

export type Domaine = 'Marketplace' | 'CRM' | 'Socle';

export interface EntreeJournal {
  id: string;
  date: Horodatage;
  type: string;
  de: Domaine;
  vers: Domaine[];
  texte: string;
}

export interface ActionEnAttente {
  /** Clé d'idempotence : la même action n'est jamais mise deux fois en file. */
  cle: string;
  type: string;
  charge: unknown;
  description: string;
  creeLe: Horodatage;
}

export interface TentativeDoublon {
  id: string;
  telephone: string;
  nom: string;
  date: Horodatage;
  compteExistantId: string;
}

export interface EtatSocle {
  comptes: Compte[];
  sessionCompteId: string | null;
  horloge: Horodatage;
  enLigne: boolean;
  fileAttente: ActionEnAttente[];
  boiteEnvoi: MessageSimule[];
  notifications: Notification[];
  journal: EntreeJournal[];
  brouillons: Record<string, unknown>;
  tentativesDoublon: TentativeDoublon[];
}
