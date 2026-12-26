import { Commune } from '../socle/referentiel/communes';
import { PositionGps } from '../socle/referentiel/plan';
import { Devise, DocumentPartage } from '../socle/evenements';
import { Horodatage } from '../socle/temps';

export const METIERS = [
  { code: 'electricien', libelle: 'Électricien' },
  { code: 'plombier', libelle: 'Plombier' },
  { code: 'mecanicien', libelle: 'Mécanicien' },
  { code: 'menuisier', libelle: 'Menuisier' },
  { code: 'peintre', libelle: 'Peintre' },
  { code: 'couturiere', libelle: 'Couturière' },
  { code: 'developpeur', libelle: 'Développeur' },
  { code: 'graphiste', libelle: 'Graphiste' },
] as const;

export type Metier = (typeof METIERS)[number]['code'];

export function libelleMetier(m: Metier): string {
  return METIERS.find((x) => x.code === m)?.libelle ?? m;
}

export interface Tarif {
  libelle: string;
  montant: number;
  devise: Devise;
}

export type StatutDossier = 'non_soumis' | 'en_attente' | 'valide' | 'refuse';

export interface Justificatif {
  id: string;
  nom: string;
  nature: 'identite' | 'qualification' | 'realisation' | 'reference';
  deposeLe: Horodatage;
}

export interface DecisionDossier {
  date: Horodatage;
  decision: 'soumis' | 'valide' | 'refuse';
  motif?: string;
  par: string;
}

export interface Dossier {
  statut: StatutDossier;
  justificatifs: Justificatif[];
  soumisLe?: Horodatage;
  historique: DecisionDossier[];
}

export interface ProfilPro {
  /** Identique à l'identifiant du compte professionnel. */
  compteId: string;
  metiers: Metier[];
  commune: Commune;
  zones: Commune[];
  description: string;
  tarifs: Tarif[];
  disponibilites: string;
  /** Identifiants d'illustrations, 10 au maximum. */
  photos: string[];
  dossier: Dossier;
  /** Profil retiré par la modération. */
  retire: boolean;
}

export type StatutPrestation = 'envoyee' | 'acceptee' | 'refusee' | 'annulee' | 'realisee' | 'confirmee';
export type Acteur = 'client' | 'pro';

export interface EtapePrestation {
  statut: StatutPrestation;
  date: Horodatage;
  par: Acteur;
}

/** Une demande de prestation et son cycle de vie (FP4). */
export interface Prestation {
  id: string;
  clientCompteId: string;
  proCompteId: string;
  metier: Metier;
  besoin: string;
  /** Date et heure souhaitées, devenues la date prévue une fois la demande acceptée. */
  datePrevue: Horodatage;
  commune: Commune;
  quartier: string;
  repere: string;
  /** FA6 : position GPS facultative, simulée dans la maquette. */
  position?: PositionGps;
  statut: StatutPrestation;
  historique: EtapePrestation[];
  creeLe: Horodatage;
  /** Clé d'idempotence de l'envoi : un double envoi ne crée pas deux demandes. */
  cleEnvoi?: string;
}

export interface Avis {
  id: string;
  prestationId: string;
  proCompteId: string;
  clientCompteId: string;
  note: number;
  commentaire?: string;
  date: Horodatage;
  reponse?: { texte: string; date: Horodatage };
  retire: boolean;
}

export type CibleSignalement = { type: 'profil'; id: string } | { type: 'avis'; id: string };
export type StatutSignalement = 'ouvert' | 'contenu_retire' | 'compte_suspendu' | 'classe';

export interface Signalement {
  id: string;
  cible: CibleSignalement;
  motif: string;
  auteurCompteId: string;
  date: Horodatage;
  statut: StatutSignalement;
  traitement?: { date: Horodatage; par: string; commentaire?: string };
}

export interface EtatMarketplace {
  profils: ProfilPro[];
  prestations: Prestation[];
  avis: Avis[];
  signalements: Signalement[];
  /** Copies des devis et factures reçus par les clients (alimentées par les événements du CRM). */
  documentsRecus: DocumentPartage[];
}

export const MOTIFS_SIGNALEMENT = [
  "Arnaque ou demande d'argent d'avance",
  'Faux profil ou usurpation',
  'Propos insultants',
  'Autre problème',
] as const;
