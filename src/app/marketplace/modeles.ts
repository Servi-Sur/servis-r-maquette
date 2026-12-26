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
  /** Photos du problème, reprises de la conversation si le client le souhaite. */
  photos?: PhotoJointe[];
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

export type CibleSignalement = { type: 'profil'; id: string } | { type: 'avis'; id: string } | { type: 'conversation'; id: string };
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
  /** FP14 : une conversation par couple client-professionnel (R16). */
  conversations: Conversation[];
  /** R21 : qui accepte d'être relancé sur WhatsApp avant l'acceptation d'une demande. */
  preferencesRelance: PreferenceRelance[];
}

// --- Messagerie (FP14, R16 à R21) ---------------------------------------------

/** Photo jointe : une illustration d'exemple fournie par la démo, ou une photo compressée dans le navigateur. */
export type PhotoJointe =
  | { id: string; source: 'exemple'; nom: string }
  | { id: string; source: 'appareil'; dataUrl: string; octets: number };

export type NatureEtape =
  | 'demande_envoyee'
  | 'demande_acceptee'
  | 'demande_refusee'
  | 'demande_annulee'
  | 'devis_envoye'
  | 'modification_demandee'
  | 'devis_accepte'
  | 'devis_refuse'
  | 'prestation_confirmee';

/** Étape affichée dans le fil : un appui ouvre la demande ou le devis concerné. */
export interface EtapeConversation {
  nature: NatureEtape;
  cible: { type: 'demande' | 'devis'; id: string };
  /** Précision courte : objet de la demande ou numéro du devis. */
  detail: string;
}

/** Un message ne se modifie pas et ne se supprime pas (R20). */
export interface MessageConversation {
  id: string;
  /** Le client, le professionnel, ou « etape » pour une étape de la demande ou du devis. */
  auteur: Acteur | 'etape';
  date: Horodatage;
  texte?: string;
  photos?: PhotoJointe[];
  etape?: EtapeConversation;
  /** Clé d'idempotence : un message renvoyé au retour du réseau n'est ajouté qu'une fois. */
  cle: string;
}

export interface Conversation {
  id: string;
  clientCompteId: string;
  proCompteId: string;
  creeLe: Horodatage;
  /** Messages et étapes, dans l'ordre. */
  messages: MessageConversation[];
  /** Nombre de messages déjà vus par chacun : sert aux non lus et à l'état « lu ». */
  lus: Record<Acteur, number>;
  /** R20 : qui a bloqué l'autre. */
  bloquePar: Acteur[];
}

export interface PreferenceRelance {
  compteId: string;
  /** « J'accepte d'être relancé sur WhatsApp avant d'accepter une demande » : décoché par défaut. */
  avantAcceptation: boolean;
  date: Horodatage;
}

export const MOTIFS_SIGNALEMENT = [
  "Arnaque ou demande d'argent d'avance",
  'Faux profil ou usurpation',
  'Propos insultants',
  'Autre problème',
] as const;
