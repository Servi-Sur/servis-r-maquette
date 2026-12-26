import { Commune } from './referentiel/communes';
import { Domaine } from './socle.modeles';
import { Horodatage } from './temps';

/**
 * Contrat d'échange entre la marketplace et le CRM.
 * Les deux domaines ne s'importent jamais : ils ne partagent que ces types.
 */
export type Devise = 'CDF' | 'USD';

export interface LigneDocument {
  libelle: string;
  quantite: number;
  prixUnitaire: number;
}

/** Copie d'un devis ou d'une facture transmise au client qui a un compte. */
export interface DocumentPartage {
  id: string;
  type: 'devis' | 'facture';
  numero: string;
  proCompteId: string;
  proNom: string;
  clientCompteId: string;
  lignes: LigneDocument[];
  devise: Devise;
  total: number;
  date: Horodatage;
  statut: string;
  /** R19 : numéro de version du devis (1 si absent) et version qu'il remplace. */
  version?: number;
  remplaceId?: string;
}

export type Evenement =
  | {
      type: 'DemandeEnvoyee';
      demandeId: string;
      proCompteId: string;
      clientCompteId: string;
      besoin: string;
    }
  | {
      type: 'DemandeAcceptee';
      demandeId: string;
      proCompteId: string;
      client: { compteId: string; nom: string; telephone: string; commune: Commune };
      rendezVous: { date: Horodatage; commune: Commune; quartier: string; repere: string; objet: string };
    }
  | { type: 'DemandeRefusee'; demandeId: string; proCompteId: string; clientCompteId: string }
  | { type: 'DemandeAnnulee'; demandeId: string; proCompteId: string; clientCompteId: string; par: 'client' | 'pro' }
  | { type: 'RendezVousTermine'; demandeId: string; proCompteId: string }
  | { type: 'RendezVousAnnule'; demandeId: string; proCompteId: string }
  | { type: 'PrestationRealisee'; demandeId: string; proCompteId: string; clientCompteId: string }
  | { type: 'PrestationConfirmee'; demandeId: string; proCompteId: string; clientCompteId: string }
  | { type: 'AvisPublie'; demandeId: string; proCompteId: string; note: number }
  | { type: 'DevisEnvoye'; document: DocumentPartage }
  | { type: 'DevisAccepte'; devisId: string; proCompteId: string; clientCompteId: string }
  | { type: 'DevisRefuse'; devisId: string; proCompteId: string; clientCompteId: string }
  | { type: 'ModificationDemandee'; devisId: string; proCompteId: string; clientCompteId: string; commentaire: string }
  | { type: 'FactureEmise'; document: DocumentPartage }
  | { type: 'FactureEncaissee'; factureId: string; proCompteId: string; clientCompteId?: string }
  | { type: 'CompteCree'; compteId: string; role: 'client' | 'pro' }
  | { type: 'CompteSupprime'; compteId: string }
  | { type: 'CompteSuspendu'; compteId: string }
  | { type: 'HorlogeAvancee'; de: Horodatage; a: Horodatage };

export type TypeEvenement = Evenement['type'];
export type EvenementDe<T extends TypeEvenement> = Extract<Evenement, { type: T }>;

/** Origine et destinataires de chaque événement, pour le journal. */
export const ROUTAGE: Record<TypeEvenement, { de: Domaine; vers: Domaine[] }> = {
  DemandeEnvoyee: { de: 'Marketplace', vers: ['Socle'] },
  DemandeAcceptee: { de: 'Marketplace', vers: ['CRM'] },
  DemandeRefusee: { de: 'Marketplace', vers: ['Socle'] },
  DemandeAnnulee: { de: 'Marketplace', vers: ['CRM'] },
  RendezVousTermine: { de: 'CRM', vers: ['Marketplace'] },
  RendezVousAnnule: { de: 'CRM', vers: ['Marketplace'] },
  PrestationRealisee: { de: 'Marketplace', vers: ['CRM'] },
  PrestationConfirmee: { de: 'Marketplace', vers: ['CRM'] },
  AvisPublie: { de: 'Marketplace', vers: ['Socle'] },
  DevisEnvoye: { de: 'CRM', vers: ['Marketplace'] },
  DevisAccepte: { de: 'Marketplace', vers: ['CRM'] },
  DevisRefuse: { de: 'Marketplace', vers: ['CRM'] },
  ModificationDemandee: { de: 'Marketplace', vers: ['CRM'] },
  FactureEmise: { de: 'CRM', vers: ['Marketplace'] },
  FactureEncaissee: { de: 'CRM', vers: ['Marketplace'] },
  CompteCree: { de: 'Socle', vers: ['Marketplace'] },
  CompteSupprime: { de: 'Socle', vers: ['Marketplace', 'CRM'] },
  CompteSuspendu: { de: 'Socle', vers: ['Marketplace'] },
  HorlogeAvancee: { de: 'Socle', vers: ['CRM'] },
};

/** Description en langage clair, affichée dans le journal de la barre de démo. */
export function decrireEvenement(e: Evenement, nom: (compteId: string) => string): string {
  switch (e.type) {
    case 'DemandeEnvoyee':
      return `${nom(e.clientCompteId)} envoie une demande à ${nom(e.proCompteId)} : « ${e.besoin} ».`;
    case 'DemandeAcceptee':
      return `${nom(e.proCompteId)} accepte la demande de ${e.client.nom}. Le CRM reçoit le client et le rendez-vous.`;
    case 'DemandeRefusee':
      return `${nom(e.proCompteId)} refuse la demande de ${nom(e.clientCompteId)}.`;
    case 'DemandeAnnulee':
      return `La prestation entre ${nom(e.clientCompteId)} et ${nom(e.proCompteId)} est annulée par le ${e.par === 'client' ? 'client' : 'professionnel'}. Le CRM annule le rendez-vous.`;
    case 'RendezVousTermine':
      return `${nom(e.proCompteId)} marque le rendez-vous comme terminé dans son CRM. La marketplace passe la prestation à « réalisée ».`;
    case 'RendezVousAnnule':
      return `${nom(e.proCompteId)} annule le rendez-vous dans son CRM. La marketplace annule la prestation.`;
    case 'PrestationRealisee':
      return `La prestation de ${nom(e.proCompteId)} est déclarée réalisée. ${nom(e.clientCompteId)} peut la confirmer.`;
    case 'PrestationConfirmee':
      return `${nom(e.clientCompteId)} confirme la prestation de ${nom(e.proCompteId)}. Elle compte désormais dans la réputation.`;
    case 'AvisPublie':
      return `Avis publié sur ${nom(e.proCompteId)} : ${e.note} sur 5. La note moyenne est recalculée.`;
    case 'DevisEnvoye':
      return `Le CRM de ${e.document.proNom} transmet le devis ${e.document.numero}${(e.document.version ?? 1) > 1 ? ` (version ${e.document.version})` : ''} à ${nom(e.document.clientCompteId)}. Il apparaît dans leur conversation.`;
    case 'DevisAccepte':
      return `${nom(e.clientCompteId)} accepte un devis. Le CRM de ${nom(e.proCompteId)} le passe à « accepté » : c'est l'accord sur le prix.`;
    case 'DevisRefuse':
      return `${nom(e.clientCompteId)} refuse un devis. Le CRM de ${nom(e.proCompteId)} est mis à jour.`;
    case 'ModificationDemandee':
      return `${nom(e.clientCompteId)} demande une modification du devis : « ${e.commentaire} ». Le CRM de ${nom(e.proCompteId)} attend une nouvelle version.`;
    case 'FactureEmise':
      return `Le CRM de ${e.document.proNom} émet la facture ${e.document.numero} et la transmet à ${nom(e.document.clientCompteId)}.`;
    case 'FactureEncaissee':
      return `${nom(e.proCompteId)} déclare l'encaissement d'une facture.`;
    case 'CompteCree':
      return `Nouveau compte ${e.role === 'pro' ? 'professionnel' : 'client'} : ${nom(e.compteId)}.${e.role === 'pro' ? ' La marketplace lui crée une fiche vide.' : ''}`;
    case 'CompteSupprime':
      return `Le compte de ${nom(e.compteId)} est supprimé. Les domaines effacent ou détachent ses données.`;
    case 'CompteSuspendu':
      return `Le compte de ${nom(e.compteId)} est suspendu. Son profil n'apparaît plus dans les recherches.`;
    case 'HorlogeAvancee':
      return `L'horloge simulée passe au ${e.a.slice(8, 10)}/${e.a.slice(5, 7)} à ${e.a.slice(11, 16)}. Le CRM vérifie les rappels de la veille.`;
  }
}
