import { Commune } from '../../socle/referentiel/communes';
import { Metier, StatutDossier, Tarif } from '../../marketplace/modeles';

/** Date de départ de l'horloge simulée : lundi 22 mars 2027, 9 h. */
export const DEBUT_DEMO = '2027-03-22T09:00';

export const ID_ADMIN = 'adm-1';
export const ID_CLIENT_DEMO = 'cli-1';
export const ID_PRO_A = 'pro-a';
export const ID_PRO_B = 'pro-b';

export const tel = (n: number) => `+243000000${String(n).padStart(3, '0')}`;

export interface ClientDemo {
  id: string;
  nom: string;
  commune: Commune;
  n: number;
  email?: string;
  creeLe: string;
}

export const CLIENTS: ClientDemo[] = [
  { id: 'cli-1', nom: 'Mireille Kabongo', commune: 'Lemba', n: 1, email: 'mireille.kabongo@exemple.test', creeLe: '2026-10-04T10:12' },
  { id: 'cli-2', nom: 'Didier Mukendi', commune: 'Limete', n: 2, email: 'didier.mukendi@exemple.test', creeLe: '2026-09-18T19:40' },
  { id: 'cli-3', nom: 'Esther Nzuzi', commune: 'Ngaliema', n: 3, creeLe: '2026-11-02T08:05' },
  { id: 'cli-4', nom: 'Hervé Tshibangu', commune: 'Kalamu', n: 4, email: 'herve.tshibangu@exemple.test', creeLe: '2026-08-27T12:30' },
  { id: 'cli-5', nom: 'Ruth Malu', commune: 'Bandalungwa', n: 5, creeLe: '2026-10-21T17:15' },
  { id: 'cli-6', nom: 'Olivier Kasongo', commune: 'Gombe', n: 6, email: 'olivier.kasongo@exemple.test', creeLe: '2026-09-02T09:50' },
  { id: 'cli-7', nom: 'Nadège Bolamba', commune: 'Masina', n: 7, creeLe: '2026-12-11T14:00' },
  { id: 'cli-8', nom: 'Fiston Lukusa', commune: 'Matete', n: 8, email: 'fiston.lukusa@exemple.test', creeLe: '2026-11-29T20:20' },
];

export interface ProDemo {
  id: string;
  nom: string;
  n: number;
  metiers: Metier[];
  commune: Commune;
  zones: Commune[];
  telephoneConfirme: boolean;
  email?: string;
  statutCompte?: 'actif' | 'suspendu';
  dossier: StatutDossier;
  soumisLe?: string;
  motifRefus?: string;
  creeLe: string;
  description: string;
  disponibilites: string;
  tarifs: Tarif[];
  nbPhotos: number;
  /** Notes des prestations confirmées générées (une note = un avis). */
  notes: number[];
  /** Prestations confirmées sans avis. */
  confirmeesSansAvis?: number;
}

const T = (libelle: string, montant: number, devise: 'CDF' | 'USD' = 'CDF'): Tarif => ({ libelle, montant, devise });

export const PROS: ProDemo[] = [
  {
    id: 'pro-a', nom: 'Patrick Mbuyi', n: 11, metiers: ['electricien'], commune: 'Limete', zones: ['Lemba', 'Matete', 'Ngaba', 'Kalamu'],
    telephoneConfirme: true, email: 'patrick.mbuyi@exemple.test', dossier: 'valide', creeLe: '2025-06-14T10:00',
    description: "Électricien depuis 12 ans. Installation, dépannage, mise aux normes de tableaux électriques. Je travaille aussi pour les commerces et les églises.",
    disponibilites: 'Du lundi au samedi, de 7 h à 18 h. Dépannage urgent le dimanche.',
    tarifs: [T('Déplacement et diagnostic', 10000), T("Pose d'une prise ou d'un interrupteur", 15000), T('Mise aux normes d\'un tableau', 250, 'USD')],
    nbPhotos: 4, notes: [],
  },
  {
    id: 'pro-b', nom: 'Grâce Nsimba', n: 12, metiers: ['plombier'], commune: 'Kalamu', zones: ['Kasa-Vubu', 'Ngiri-Ngiri', 'Limete'],
    telephoneConfirme: true, email: 'grace.nsimba@exemple.test', dossier: 'valide', creeLe: '2025-11-03T09:00',
    description: 'Plombière. Fuites, robinetterie, chauffe-eau, citernes et pompes. Devis gratuit sur place.',
    disponibilites: 'Du lundi au vendredi, de 8 h à 17 h.',
    tarifs: [T('Recherche de fuite', 20000), T('Changement de robinet', 25000), T('Installation de citerne', 120, 'USD')],
    nbPhotos: 3, notes: [],
  },
  {
    id: 'pro-3', nom: 'Joël Kanku', n: 13, metiers: ['electricien'], commune: 'Lemba', zones: [],
    telephoneConfirme: false, email: 'joel.kanku@exemple.test', dossier: 'non_soumis', creeLe: '2027-02-26T16:00',
    description: 'Jeune électricien, petits travaux et dépannages dans Lemba.',
    disponibilites: 'Tous les jours après 14 h.',
    tarifs: [T('Dépannage simple', 8000)], nbPhotos: 1, notes: [],
  },
  {
    id: 'pro-4', nom: 'Christian Ilunga', n: 14, metiers: ['electricien'], commune: 'Matete', zones: ['Lemba', 'Kisenso'],
    telephoneConfirme: true, dossier: 'valide', creeLe: '2024-09-10T08:00',
    description: 'Électricité bâtiment et groupes électrogènes.',
    disponibilites: 'Du lundi au samedi.',
    tarifs: [T('Diagnostic', 12000), T('Raccordement de groupe électrogène', 60, 'USD')], nbPhotos: 3, notes: [3, 4, 3, 2, 4, 3, 4],
  },
  {
    id: 'pro-5', nom: 'Aimé Lutete', n: 15, metiers: ['electricien'], commune: 'Gombe', zones: ['Kinshasa', 'Barumbu', 'Lingwala'],
    telephoneConfirme: true, dossier: 'valide', creeLe: '2023-04-02T08:00',
    description: 'Électricien pour bureaux et appartements. Onduleurs et panneaux solaires.',
    disponibilites: 'Du lundi au vendredi, de 8 h à 16 h.',
    tarifs: [T('Diagnostic', 15000), T('Installation solaire (kit 1 kW)', 900, 'USD')], nbPhotos: 5, notes: [5, 5, 5, 4, 5, 5, 5, 5],
  },
  {
    id: 'pro-6', nom: 'Blaise Makiese', n: 16, metiers: ['plombier'], commune: 'Ngaliema', zones: ['Kintambo', 'Selembao'],
    telephoneConfirme: true, dossier: 'valide', creeLe: '2024-02-19T08:00',
    description: 'Plomberie générale, sanitaires et évacuations.',
    disponibilites: 'Du lundi au samedi, de 7 h à 17 h.',
    tarifs: [T('Débouchage', 30000), T('Pose de WC', 80, 'USD')], nbPhotos: 3, notes: [5, 4, 5, 4, 5],
  },
  {
    id: 'pro-7', nom: 'Serge Mavungu', n: 17, metiers: ['mecanicien'], commune: 'Masina', zones: ['Ndjili', 'Kimbanseke', 'Limete'],
    telephoneConfirme: true, dossier: 'valide', creeLe: '2023-11-07T08:00',
    description: 'Mécanique auto toutes marques, vidange, freins, diagnostic. Je me déplace.',
    disponibilites: 'Tous les jours sauf dimanche.',
    tarifs: [T('Vidange', 35000), T('Plaquettes de frein (main-d\'œuvre)', 25, 'USD')], nbPhotos: 4, notes: [5, 5, 5, 5, 4, 5, 5, 5, 5], confirmeesSansAvis: 3,
  },
  {
    id: 'pro-8', nom: 'Trésor Mpia', n: 18, metiers: ['mecanicien'], commune: 'Kimbanseke', zones: ['Masina'],
    telephoneConfirme: true, dossier: 'en_attente', soumisLe: '2027-03-19T15:00', creeLe: '2027-03-12T08:00',
    description: 'Mécanicien moto et voiture, réparation à domicile.',
    disponibilites: 'Du lundi au samedi.',
    tarifs: [T('Réparation moto', 20000)], nbPhotos: 2, notes: [4],
  },
  {
    id: 'pro-9', nom: 'Jonathan Kalonji', n: 19, metiers: ['menuisier'], commune: 'Kintambo', zones: ['Ngaliema', 'Bandalungwa', 'Gombe', 'Lemba'],
    telephoneConfirme: true, dossier: 'valide', creeLe: '2024-06-21T08:00',
    description: 'Menuiserie bois : portes, placards, lits et meubles sur mesure.',
    disponibilites: 'Du lundi au samedi, atelier à Kintambo.',
    tarifs: [T('Porte intérieure posée', 150, 'USD'), T('Réparation de meuble', 30000)], nbPhotos: 4, notes: [4, 5, 4, 5, 5],
  },
  {
    id: 'pro-10', nom: 'Papy Nkosi', n: 20, metiers: ['menuisier'], commune: 'Selembao', zones: [],
    telephoneConfirme: true, dossier: 'refuse', soumisLe: '2027-03-01T10:00', motifRefus: "Pièce d'identité illisible : merci d'envoyer une photo nette de la carte d'électeur.", creeLe: '2027-02-20T08:00',
    description: 'Menuiserie, tables et chaises.',
    disponibilites: 'En semaine.',
    tarifs: [T('Table 6 places', 120, 'USD')], nbPhotos: 2, notes: [4],
  },
  {
    id: 'pro-11', nom: 'Cédric Mfumu', n: 21, metiers: ['peintre'], commune: 'Bandalungwa', zones: ['Kintambo', 'Ngiri-Ngiri'],
    telephoneConfirme: true, dossier: 'valide', creeLe: '2025-01-15T08:00',
    description: 'Peinture intérieure et façades, enduits.',
    disponibilites: 'Du lundi au samedi.',
    tarifs: [T('Peinture au m²', 3000), T('Façade (forfait maison)', 400, 'USD')], nbPhotos: 3, notes: [3, 4, 3, 3, 4],
  },
  {
    id: 'pro-12', nom: 'Rodrigue Kitenge', n: 22, metiers: ['peintre'], commune: 'Ngiri-Ngiri', zones: [],
    telephoneConfirme: true, dossier: 'valide', statutCompte: 'suspendu', creeLe: '2025-05-05T08:00',
    description: 'Peinture et décoration.',
    disponibilites: 'Sur rendez-vous.',
    tarifs: [T('Peinture au m²', 2500)], nbPhotos: 2, notes: [2, 1, 3],
  },
  {
    id: 'pro-13', nom: 'Henriette Mbala', n: 23, metiers: ['couturiere'], commune: 'Kasa-Vubu', zones: ['Kinshasa', 'Lingwala', 'Kalamu', 'Lemba'],
    telephoneConfirme: true, dossier: 'valide', creeLe: '2022-12-01T08:00',
    description: 'Couture sur mesure en pagne et wax, robes de cérémonie, uniformes scolaires.',
    disponibilites: "Atelier ouvert du lundi au samedi.",
    tarifs: [T('Robe simple', 25000), T('Ensemble de cérémonie', 60, 'USD')], nbPhotos: 5, notes: [5, 5, 5, 5, 4, 5],
  },
  {
    id: 'pro-14', nom: 'Agnès Kiese', n: 24, metiers: ['couturiere'], commune: 'Lingwala', zones: [],
    telephoneConfirme: false, email: 'agnes.kiese@exemple.test', dossier: 'valide', creeLe: '2026-07-08T08:00',
    description: 'Retouches et couture enfants.',
    disponibilites: 'Du mardi au samedi.',
    tarifs: [T('Retouche', 5000)], nbPhotos: 2, notes: [4, 5],
  },
  {
    id: 'pro-15', nom: 'Josué Kabeya', n: 25, metiers: ['developpeur'], commune: 'Gombe', zones: ['Ngaliema', 'Lingwala'],
    telephoneConfirme: true, dossier: 'valide', creeLe: '2024-10-30T08:00',
    description: 'Sites web et applications pour commerces. Formation à la prise en main.',
    disponibilites: 'Du lundi au vendredi.',
    tarifs: [T('Site vitrine', 350, 'USD'), T('Heure de formation', 20, 'USD')], nbPhotos: 3, notes: [5, 4, 5],
  },
  {
    id: 'pro-16', nom: 'Prisca Ngalula', n: 26, metiers: ['developpeur', 'graphiste'], commune: 'Ngaliema', zones: ['Kintambo'],
    telephoneConfirme: true, dossier: 'en_attente', soumisLe: '2027-03-22T08:00', creeLe: '2027-03-15T08:00',
    description: 'Développeuse et graphiste : petites applications, logos et cartes de visite.',
    disponibilites: 'Du lundi au samedi.',
    tarifs: [T('Logo', 80, 'USD')], nbPhotos: 2, notes: [],
  },
  {
    id: 'pro-17', nom: 'Benjamin Tshimanga', n: 27, metiers: ['graphiste'], commune: 'Kinshasa', zones: ['Gombe', 'Barumbu'],
    telephoneConfirme: true, dossier: 'valide', creeLe: '2025-03-12T08:00',
    description: 'Affiches, logos, banderoles et menus pour restaurants.',
    disponibilites: 'Du lundi au vendredi.',
    tarifs: [T('Affiche A3', 40, 'USD'), T('Carte de visite (maquette)', 25000)], nbPhotos: 4, notes: [4, 4, 5, 4],
  },
  {
    id: 'pro-18', nom: 'Laetitia Mwamba', n: 28, metiers: ['graphiste'], commune: 'Barumbu', zones: [],
    telephoneConfirme: true, dossier: 'valide', creeLe: '2027-01-20T08:00',
    description: 'Graphiste, identité visuelle des petites entreprises.',
    disponibilites: 'Du lundi au samedi.',
    tarifs: [T('Logo et charte simple', 120, 'USD')], nbPhotos: 2, notes: [],
  },
  {
    id: 'pro-19', nom: 'Dieudonné Ekofo', n: 29, metiers: ['plombier'], commune: 'Ndjili', zones: ['Masina'],
    telephoneConfirme: true, dossier: 'en_attente', soumisLe: '2027-03-18T10:00', creeLe: '2027-03-10T08:00',
    description: 'Plombier, tous travaux. Paiement d\'avance demandé.',
    disponibilites: 'Tous les jours.',
    tarifs: [T('Intervention', 15000)], nbPhotos: 0, notes: [],
  },
  {
    id: 'pro-20', nom: 'Gloria Lusamba', n: 30, metiers: ['mecanicien'], commune: 'Makala', zones: ['Ngaba', 'Bumbu', 'Selembao'],
    telephoneConfirme: true, dossier: 'valide', creeLe: '2025-08-18T08:00',
    description: 'Mécanicienne, entretien et diagnostic électronique.',
    disponibilites: 'Du lundi au vendredi.',
    tarifs: [T('Diagnostic électronique', 20, 'USD')], nbPhotos: 3, notes: [3, 4, 4, 3],
  },
];

/** Clients hors plateforme du professionnel A (R9 : nom, téléphone, commune). */
export const HORS_PLATEFORME_A: { cle: string; nom: string; commune: Commune; n: number; creeLe: string }[] = [
  { cle: 'h1', nom: 'Chantal Mavinga', commune: 'Limete', n: 201, creeLe: '2025-09-02T10:00' },
  { cle: 'h2', nom: 'Restaurant Chez Tantine Jeanne', commune: 'Limete', n: 202, creeLe: '2025-10-11T10:00' },
  { cle: 'h3', nom: 'Albert Mukoko', commune: 'Lemba', n: 203, creeLe: '2026-01-20T10:00' },
  { cle: 'h4', nom: 'Joseph Kiala', commune: 'Matete', n: 204, creeLe: '2026-04-08T10:00' },
  { cle: 'h5', nom: 'Clarisse Mbombo', commune: 'Ngaba', n: 205, creeLe: '2026-06-15T10:00' },
  { cle: 'h6', nom: 'Pharmacie du Rond-Point', commune: 'Kalamu', n: 206, creeLe: '2026-08-30T10:00' },
  { cle: 'h7', nom: 'Emmanuel Tshala', commune: 'Lemba', n: 207, creeLe: '2026-10-05T10:00' },
  { cle: 'h8', nom: 'Béatrice Nlandu', commune: 'Limete', n: 208, creeLe: '2026-11-22T10:00' },
  { cle: 'h9', nom: 'Atelier Kanda Couture', commune: 'Kalamu', n: 209, creeLe: '2027-01-14T10:00' },
];

export const HORS_PLATEFORME_B: { cle: string; nom: string; commune: Commune; n: number; creeLe: string }[] = [
  { cle: 'hb1', nom: 'Marie-Jeanne Lufuluabo', commune: 'Kalamu', n: 301, creeLe: '2026-02-10T10:00' },
  { cle: 'hb2', nom: 'Garage Mbote', commune: 'Kasa-Vubu', n: 302, creeLe: '2026-07-01T10:00' },
  { cle: 'hb3', nom: 'Paul Ngoy', commune: 'Ngiri-Ngiri', n: 303, creeLe: '2026-12-03T10:00' },
];

export const BESOINS: Record<Metier, string[]> = {
  electricien: ['Prises qui ne marchent plus', 'Disjoncteur qui saute', 'Installation de lampes', 'Raccordement du compteur'],
  plombier: ['Fuite sous l\'évier', 'Robinet à changer', 'WC bouché', 'Pompe de citerne en panne'],
  mecanicien: ['Vidange et filtres', 'Bruit au freinage', 'Voiture qui ne démarre plus', 'Révision complète'],
  menuisier: ['Porte qui ferme mal', 'Placard sur mesure', 'Réparation de chaises', 'Lit en bois'],
  peintre: ['Peinture du salon', 'Façade à repeindre', 'Chambre d\'enfant', 'Portail métallique'],
  couturiere: ['Robe pour un mariage', 'Uniformes scolaires', 'Retouche de pantalons', 'Chemise en wax'],
  developpeur: ['Site pour ma boutique', 'Application de caisse', 'Formation à Excel', 'Page Facebook professionnelle'],
  graphiste: ['Logo pour mon commerce', 'Affiche pour un événement', 'Cartes de visite', 'Menu de restaurant'],
};

export const COMMENTAIRES: Record<number, string[]> = {
  5: ['Travail propre et rapide.', 'Très professionnel, je recommande.', "À l'heure et soigneux.", 'Prix respecté, travail bien fait.', ''],
  4: ['Bon travail, un peu de retard.', 'Sérieux, prix correct.', "Satisfait dans l'ensemble.", ''],
  3: ['Travail correct mais il a fallu revenir.', 'Moyen, communication difficile.', ''],
  2: ['Travail inachevé le premier jour.', 'Déçu par le résultat.'],
  1: ["Ne s'est pas présenté au deuxième rendez-vous."],
};
