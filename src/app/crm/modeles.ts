import { Commune } from '../socle/referentiel/communes';
import { Devise, LigneDocument } from '../socle/evenements';
import { Horodatage } from '../socle/temps';

/** Fiche privée d'un client dans le fichier d'UN professionnel (R7). */
export interface FicheClient {
  id: string;
  proCompteId: string;
  nom: string;
  telephone: string;
  commune: Commune;
  origine: 'marketplace' | 'manuel';
  /** Compte marketplace du client, s'il en a un (reçu par événement, jamais lu dans la marketplace). */
  clientCompteId?: string;
  /** R9 : le professionnel atteste avoir l'accord du client hors plateforme. */
  accordAtteste?: { date: Horodatage };
  /** Demandes marketplace rattachées à la fiche. */
  demandes: string[];
  creeLe: Horodatage;
  majLe: Horodatage;
}

export type StatutRdv = 'prevu' | 'termine' | 'annule';

export interface RendezVous {
  id: string;
  proCompteId: string;
  ficheId: string;
  date: Horodatage;
  dureeMinutes: number;
  objet: string;
  lieu: string;
  statut: StatutRdv;
  /** Rendez-vous créé depuis une demande acceptée (clé d'idempotence, FP13). */
  demandeId?: string;
  rappelEnvoye: boolean;
}

/** modification_demandee : le client a demandé une modification ; cette version ne peut plus être acceptée (R19). */
export type StatutDevis = 'brouillon' | 'envoye' | 'accepte' | 'refuse' | 'modification_demandee';

export interface Devis {
  id: string;
  proCompteId: string;
  numero: string;
  ficheId: string;
  objet: string;
  lignes: LigneDocument[];
  devise: Devise;
  statut: StatutDevis;
  creeLe: Horodatage;
  envoyeLe?: Horodatage;
  reponse?: { date: Horodatage; par: 'client' | 'pro' };
  factureId?: string;
  /** R19 : version du devis (1 si absent). Les versions d'un même devis gardent le même numéro. */
  version?: number;
  /** Version précédente, remplacée par celle-ci. */
  remplaceId?: string;
  /** Version suivante : celle-ci reste consultable, en lecture seule. */
  remplacePar?: string;
  /** Commentaire du client qui a demandé la modification (obligatoire). */
  modification?: { commentaire: string; date: Horodatage; par: 'client' | 'pro' };
}

export interface Facture {
  id: string;
  proCompteId: string;
  numero: string;
  ficheId: string;
  devisId?: string;
  objet: string;
  lignes: LigneDocument[];
  devise: Devise;
  total: number;
  emiseLe: Horodatage;
  /** Instantané des mentions au moment de l'émission. */
  emetteur: { nom: string; telephone: string; commune: Commune; immatriculation?: string };
  client: { nom: string; telephone: string; commune: Commune };
  encaisseLe?: Horodatage;
}

export interface ParametresPro {
  proCompteId: string;
  immatriculation?: string;
  compteurs: Record<string, number>;
}

/** R15 : lien temporaire vers un document, lisible sans compte. */
export interface LienPartage {
  jeton: string;
  type: 'devis' | 'facture';
  documentId: string;
  proCompteId: string;
  creeLe: Horodatage;
  expireLe: Horodatage;
}

export interface EtatCrm {
  fiches: FicheClient[];
  rendezVous: RendezVous[];
  devis: Devis[];
  factures: Facture[];
  parametres: ParametresPro[];
  liensPartage: LienPartage[];
}
