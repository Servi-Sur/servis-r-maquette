import { EvenementDe } from '../../socle/evenements';
import { normaliserTelephone } from '../../socle/referentiel/telephone';
import { Horodatage } from '../../socle/temps';
import { EtatCrm, FicheClient, RendezVous } from '../modeles';

export interface ResultatIntegration {
  etat: EtatCrm;
  fiche: FicheClient;
  rendezVous: RendezVous;
  /** 'creee' : nouvelle fiche ; 'completee' : numéro déjà connu (R8) ; 'deja_traitee' : demande déjà intégrée. */
  issue: 'creee' | 'completee' | 'deja_traitee';
}

/**
 * FP13, R8 : une demande acceptée crée (ou complète) la fiche client et crée le rendez-vous,
 * dans le fichier du professionnel concerné uniquement. Idempotent : une même demande
 * reçue deux fois ne crée qu'une fiche et qu'un rendez-vous.
 */
export function integrerDemandeAcceptee(
  etat: EtatCrm,
  e: EvenementDe<'DemandeAcceptee'>,
  maintenant: Horodatage,
  nouvelId: (prefixe: string) => string,
): ResultatIntegration {
  const rdvExistant = etat.rendezVous.find((r) => r.demandeId === e.demandeId && r.proCompteId === e.proCompteId);
  if (rdvExistant) {
    const fiche = etat.fiches.find((f) => f.id === rdvExistant.ficheId)!;
    return { etat, fiche, rendezVous: rdvExistant, issue: 'deja_traitee' };
  }

  const tel = normaliserTelephone(e.client.telephone);
  const existante = etat.fiches.find((f) => f.proCompteId === e.proCompteId && f.telephone === tel);
  let fiche: FicheClient;
  let fiches: FicheClient[];
  if (existante) {
    fiche = {
      ...existante,
      clientCompteId: existante.clientCompteId ?? e.client.compteId,
      demandes: existante.demandes.includes(e.demandeId) ? existante.demandes : [...existante.demandes, e.demandeId],
      majLe: maintenant,
    };
    fiches = etat.fiches.map((f) => (f.id === fiche.id ? fiche : f));
  } else {
    fiche = {
      id: nouvelId('fiche'),
      proCompteId: e.proCompteId,
      nom: e.client.nom,
      telephone: tel,
      commune: e.client.commune,
      origine: 'marketplace',
      clientCompteId: e.client.compteId,
      demandes: [e.demandeId],
      creeLe: maintenant,
      majLe: maintenant,
    };
    fiches = [...etat.fiches, fiche];
  }

  const r = e.rendezVous;
  const rendezVous: RendezVous = {
    id: nouvelId('rdv'),
    proCompteId: e.proCompteId,
    ficheId: fiche.id,
    date: r.date,
    dureeMinutes: 120,
    objet: r.objet,
    lieu: [r.commune, r.quartier, r.repere].filter(Boolean).join(', '),
    statut: 'prevu',
    demandeId: e.demandeId,
    rappelEnvoye: false,
  };
  return {
    etat: { ...etat, fiches, rendezVous: [...etat.rendezVous, rendezVous] },
    fiche,
    rendezVous,
    issue: existante ? 'completee' : 'creee',
  };
}

/** R9 : un client ajouté à la main ne porte que nom, téléphone et commune, avec attestation d'accord. */
export function verifierAjoutManuel(
  etat: EtatCrm,
  proCompteId: string,
  s: { nom: string; telephone: string; commune: string; accord: boolean },
): Partial<Record<'nom' | 'telephone' | 'commune' | 'accord', string>> {
  const erreurs: Partial<Record<'nom' | 'telephone' | 'commune' | 'accord', string>> = {};
  if (s.nom.trim().length < 2) erreurs.nom = 'Indiquez le nom du client.';
  const tel = normaliserTelephone(s.telephone);
  if (!/^\+243\d{9}$/.test(tel)) erreurs.telephone = 'Numéro attendu : +243 suivi de 9 chiffres.';
  else if (etat.fiches.some((f) => f.proCompteId === proCompteId && f.telephone === tel)) {
    erreurs.telephone = 'Ce numéro est déjà dans votre fichier.';
  }
  if (!s.commune) erreurs.commune = 'Choisissez la commune.';
  if (!s.accord) erreurs.accord = "Vous devez attester avoir l'accord du client.";
  return erreurs;
}
