import { Devis, EtatCrm, Facture, FicheClient, ParametresPro, RendezVous } from '../../crm/modeles';
import { totalLignes } from '../../crm/regles/documents';
import { integrerDemandeAcceptee } from '../../crm/regles/fiches';
import { Acteur, Avis, Conversation, EtapeConversation, EtatMarketplace, MessageConversation, Metier, PhotoJointe, PreferenceRelance, Prestation, ProfilPro, Signalement, StatutPrestation } from '../../marketplace/modeles';
import { idConversation } from '../../marketplace/regles/messagerie';
import { Devise, DocumentPartage, LigneDocument } from '../../socle/evenements';
import { Commune } from '../../socle/referentiel/communes';
import { TEXTE_CONSENTEMENT } from '../../socle/regles/comptes';
import { Compte, EtatSocle, MessageSimule, Notification } from '../../socle/socle.modeles';
import { DonneesApplication } from '../../socle/store';
import { ajouterHeures, ajouterJours } from '../../socle/temps';
import {
  BESOINS, CLIENTS, COMMENTAIRES, DEBUT_DEMO, HORS_PLATEFORME_A, HORS_PLATEFORME_B, ID_ADMIN,
  ID_CLIENT_DEMO, ID_PRO_A, ID_PRO_B, PROS, tel,
} from './personnes';

/** Premier identifiant attribué à l'exécution : les identifiants du jeu de démo ne le croisent jamais. */
const SEQUENCE_INITIALE = 1000;

type Etape = { statut: StatutPrestation; date: string; par: 'client' | 'pro' };

/** Construit une prestation et son historique cohérent avec le cycle de vie. */
function prestation(
  id: string, clientCompteId: string, proCompteId: string, metier: Metier, besoin: string,
  creeLe: string, datePrevue: string, statut: StatutPrestation, commune: Commune, quartier: string, repere: string,
  par: Partial<Record<StatutPrestation, 'client' | 'pro'>> = {},
): Prestation {
  const h: Etape[] = [{ statut: 'envoyee', date: creeLe, par: 'client' }];
  const acceptation = ajouterHeures(creeLe, 3);
  if (statut === 'refusee') h.push({ statut: 'refusee', date: acceptation, par: 'pro' });
  if (statut === 'annulee' && par.annulee === 'client' && !par.acceptee) h.push({ statut: 'annulee', date: acceptation, par: 'client' });
  if (['acceptee', 'realisee', 'confirmee'].includes(statut) || (statut === 'annulee' && par.acceptee)) {
    h.push({ statut: 'acceptee', date: acceptation, par: 'pro' });
  }
  if (statut === 'annulee' && par.acceptee) h.push({ statut: 'annulee', date: ajouterHeures(acceptation, 20), par: par.annulee ?? 'pro' });
  if (statut === 'realisee' || (statut === 'confirmee' && par.realisee !== 'client')) {
    h.push({ statut: 'realisee', date: ajouterHeures(datePrevue, 3), par: 'pro' });
  }
  if (statut === 'confirmee') h.push({ statut: 'confirmee', date: ajouterHeures(datePrevue, 26), par: 'client' });
  return { id, clientCompteId, proCompteId, metier, besoin, datePrevue, commune, quartier, repere, statut, historique: h, creeLe };
}

const QUARTIERS: Record<string, string> = {
  Lemba: 'Salongo', Limete: 'Kingabwa', Ngaliema: 'Binza Pigeon', Kalamu: 'Matonge', Bandalungwa: 'Lingwala-Bandal',
  Gombe: 'Croix-Rouge', Masina: 'Petro-Congo', Matete: 'Mutoto',
};
const REPERES = ['Près de l\'église', 'En face de la pharmacie', 'Derrière le marché', 'À côté de l\'école primaire', 'Arrêt de bus principal'];

export function creerJeuDeDemo(): DonneesApplication {
  const maintenant = DEBUT_DEMO;
  const jour = (n: number, heure = '10:00') => ajouterJours(maintenant, n).slice(0, 10) + 'T' + heure;

  // ---------- Comptes ----------
  const consent = (date: string) => ({ donne: true, date, texte: TEXTE_CONSENTEMENT });
  const comptes: Compte[] = [
    {
      id: ID_ADMIN, role: 'admin', nom: 'Sandrine Lokwa', telephone: tel(900), commune: 'Gombe',
      statut: 'actif', telephoneConfirme: true, consentement: consent('2025-01-05T09:00'), creeLe: '2025-01-05T09:00',
    },
    ...CLIENTS.map<Compte>((c) => ({
      id: c.id, role: 'client', nom: c.nom, telephone: tel(c.n), commune: c.commune, statut: 'actif',
      telephoneConfirme: true, consentement: consent(c.creeLe), creeLe: c.creeLe,
    })),
    ...PROS.map<Compte>((p) => ({
      id: p.id, role: 'pro', nom: p.nom, telephone: tel(p.n), commune: p.commune, statut: p.statutCompte ?? 'actif',
      telephoneConfirme: true, consentement: consent(p.creeLe), creeLe: p.creeLe,
    })),
  ];
  const compte = (id: string) => comptes.find((c) => c.id === id)!;

  // ---------- Profils ----------
  const photosDe = (p: (typeof PROS)[number]) =>
    Array.from({ length: p.nbPhotos }, (_, k) => `${p.metiers[k % p.metiers.length]}~${k + 1}~${p.id}`);
  const profils: ProfilPro[] = PROS.map((p) => {
    const historique: ProfilPro['dossier']['historique'] = [];
    const soumis = p.soumisLe ?? ajouterJours(p.creeLe, 1);
    if (p.dossier !== 'non_soumis') historique.push({ date: soumis, decision: 'soumis', par: p.id });
    if (p.dossier === 'valide') historique.push({ date: ajouterHeures(soumis, 26), decision: 'valide', par: ID_ADMIN });
    if (p.dossier === 'refuse') historique.push({ date: ajouterHeures(soumis, 30), decision: 'refuse', motif: p.motifRefus, par: ID_ADMIN });
    const justificatifs =
      p.dossier === 'non_soumis'
        ? []
        : [
            { id: `just-${p.id}-1`, nom: 'carte-electeur.pdf', nature: 'identite' as const, deposeLe: soumis },
            { id: `just-${p.id}-2`, nom: `attestation-${p.metiers[0]}.pdf`, nature: 'qualification' as const, deposeLe: soumis },
            { id: `just-${p.id}-3`, nom: 'photo-chantier-1.jpg', nature: 'realisation' as const, deposeLe: soumis },
          ];
    return {
      compteId: p.id, metiers: p.metiers, commune: p.commune, zones: p.zones, description: p.description, tarifs: p.tarifs,
      disponibilites: p.disponibilites, photos: photosDe(p),
      dossier: { statut: p.dossier, justificatifs, soumisLe: p.dossier === 'non_soumis' ? undefined : soumis, historique },
      retire: false,
    };
  });
  // FA11 : le profil pro-19 réutilise les photos de pro-6 (doublon à détecter).
  profils.find((p) => p.compteId === 'pro-19')!.photos = [...profils.find((p) => p.compteId === 'pro-6')!.photos];

  // ---------- Prestations et avis ----------
  const prestations: Prestation[] = [];
  const avis: Avis[] = [];
  const ajouterAvis = (p: Prestation, note: number, commentaire: string) => {
    avis.push({
      id: `avis-${p.id}`, prestationId: p.id, proCompteId: p.proCompteId, clientCompteId: p.clientCompteId, note,
      commentaire: commentaire || undefined, date: ajouterHeures(p.datePrevue, 28), retire: false,
    });
  };
  const lieu = (clientId: string): [Commune, string, string] => {
    const c = compte(clientId);
    return [c.commune, QUARTIERS[c.commune] ?? 'Centre', REPERES[(c.telephone.charCodeAt(12) ?? 0) % REPERES.length]];
  };
  const P = (id: string, cli: string, pro: string, metier: Metier, besoin: string, creeLe: string, datePrevue: string, statut: StatutPrestation, par: Partial<Record<StatutPrestation, 'client' | 'pro'>> = {}) => {
    const [commune, quartier, repere] = lieu(cli);
    const p = prestation(id, cli, pro, metier, besoin, creeLe, datePrevue, statut, commune, quartier, repere, par);
    prestations.push(p);
    return p;
  };

  // Professionnel A : historique riche.
  ajouterAvis(P('dem-a1', 'cli-2', ID_PRO_A, 'electricien', 'Prises de la cuisine sans courant', '2026-11-10T08:30', '2026-11-14T10:00', 'confirmee'), 5, 'Travail propre, il a expliqué le problème.');
  ajouterAvis(P('dem-a2', 'cli-3', ID_PRO_A, 'electricien', 'Disjoncteur qui saute le soir', '2026-12-01T19:00', '2026-12-05T09:00', 'confirmee'), 5, 'Rapide et poli.');
  ajouterAvis(P('dem-a3', 'cli-5', ID_PRO_A, 'electricien', 'Installation de lampes dans le salon', '2027-01-05T12:00', '2027-01-09T14:00', 'confirmee'), 4, 'Bon travail, un peu en retard.');
  ajouterAvis(P('dem-a4', 'cli-6', ID_PRO_A, 'electricien', 'Tableau électrique à vérifier', '2027-01-18T09:00', '2027-01-23T10:00', 'confirmee'), 5, 'Très sérieux, devis respecté.');
  ajouterAvis(P('dem-a5', 'cli-7', ID_PRO_A, 'electricien', 'Raccordement du compteur', '2027-02-09T10:00', '2027-02-13T11:00', 'confirmee'), 4, '');
  P('dem-a6', 'cli-8', ID_PRO_A, 'electricien', 'Lampe extérieure à poser', '2027-02-23T17:00', '2027-02-27T15:00', 'confirmee', { realisee: 'client' });
  ajouterAvis(P('dem-a7', 'cli-2', ID_PRO_A, 'electricien', 'Prise du salon qui chauffe', '2027-03-02T07:45', '2027-03-06T09:00', 'confirmee'), 5, 'Deuxième fois que je le fais venir, toujours aussi bien.');
  P('dem-a8', 'cli-6', ID_PRO_A, 'electricien', 'Ajout de prises dans le bureau', '2027-03-17T11:00', jour(1, '10:00'), 'acceptee');
  P('dem-a9', 'cli-4', ID_PRO_A, 'electricien', 'Plusieurs prises ne marchent plus dans le salon', '2027-03-21T18:20', jour(3, '14:00'), 'envoyee');
  P('dem-a10', 'cli-8', ID_PRO_A, 'electricien', 'Installation de climatiseur', '2027-03-08T09:00', '2027-03-10T10:00', 'refusee');
  P('dem-a11', 'cli-5', ID_PRO_A, 'electricien', 'Lampe de la cour', '2027-01-30T10:00', '2027-02-02T10:00', 'annulee', { annulee: 'client' });
  P('dem-a12', 'cli-3', ID_PRO_A, 'electricien', 'Interrupteurs à changer', '2027-03-14T10:00', '2027-03-19T09:00', 'realisee');

  // Professionnel B.
  ajouterAvis(P('dem-b1', 'cli-2', ID_PRO_B, 'plombier', "Fuite sous l'évier", '2027-01-12T08:00', '2027-01-16T09:00', 'confirmee'), 4, 'Fuite réparée rapidement.');
  ajouterAvis(P('dem-b2', 'cli-4', ID_PRO_B, 'plombier', 'Pompe de citerne en panne', '2027-02-16T08:00', '2027-02-20T10:00', 'confirmee'), 5, 'Elle connaît son métier.');
  P('dem-b3', 'cli-5', ID_PRO_B, 'plombier', 'Robinet de la douche à changer', '2027-03-19T09:00', jour(4, '09:00'), 'acceptee');

  // Cliente de démo (Mireille).
  ajouterAvis(P('dem-m1', ID_CLIENT_DEMO, 'pro-13', 'couturiere', 'Robe pour un mariage', '2027-01-10T10:00', '2027-01-30T10:00', 'confirmee'), 5, 'Robe prête à la date prévue.');
  P('dem-m2', ID_CLIENT_DEMO, 'pro-9', 'menuisier', 'Porte de chambre qui ferme mal', '2027-03-15T09:00', '2027-03-20T10:00', 'realisee');
  P('dem-m3', ID_CLIENT_DEMO, 'pro-6', 'plombier', 'Robinet de la cuisine qui goutte', '2027-03-13T08:00', '2027-03-18T11:00', 'acceptee');
  P('dem-m4', ID_CLIENT_DEMO, 'pro-17', 'graphiste', 'Logo pour ma boutique de pagnes', '2027-03-21T20:00', jour(5, '15:00'), 'envoyee');

  // Autres professionnels : prestations confirmées générées à partir des notes.
  const autresClients = CLIENTS.map((c) => c.id).filter((id) => id !== ID_CLIENT_DEMO);
  let k = 0;
  for (const pro of PROS) {
    const total = pro.notes.length + (pro.confirmeesSansAvis ?? 0);
    for (let i = 0; i < total; i++) {
      const cli = autresClients[(k++ * 3 + i) % autresClients.length];
      const metier = pro.metiers[i % pro.metiers.length];
      const date = jour(-12 - i * 15 - (pro.n % 7), '10:00');
      const p = P(`dem-${pro.id}-${i + 1}`, cli, pro.id, metier, BESOINS[metier][i % 4], ajouterJours(date, -4), date, 'confirmee');
      if (i < pro.notes.length) {
        const note = pro.notes[i];
        const pool = COMMENTAIRES[note];
        ajouterAvis(p, note, pool[(i + pro.n) % pool.length]);
      }
    }
  }
  // Une prestation réalisée mais jamais confirmée : elle ne compte pas dans la réputation (R4).
  P('dem-x1', 'cli-7', 'pro-11', 'peintre', 'Peinture du salon', '2027-03-05T10:00', '2027-03-10T09:00', 'realisee');
  // Avis insultant signalé par le professionnel concerné.
  ajouterAvis(P('dem-x2', 'cli-4', 'pro-11', 'peintre', 'Portail métallique', '2027-03-08T10:00', '2027-03-13T09:00', 'confirmee'), 2, "Travail bâclé, c'est un voleur et un menteur.");

  // Avis avec réponse du professionnel.
  const avisA3 = avis.find((a) => a.id === 'avis-dem-a3')!;
  avisA3.reponse = { texte: 'Merci Ruth. Désolé pour le retard, les embouteillages sur le boulevard Lumumba ce jour-là.', date: '2027-01-11T08:00' };

  const signalements: Signalement[] = [
    { id: 'sig-1', cible: { type: 'profil', id: 'pro-19' }, motif: "Arnaque ou demande d'argent d'avance", auteurCompteId: 'cli-7', date: '2027-03-20T16:00', statut: 'ouvert' },
    { id: 'sig-2', cible: { type: 'avis', id: 'avis-dem-x2' }, motif: 'Propos insultants', auteurCompteId: 'pro-11', date: '2027-03-21T11:00', statut: 'ouvert' },
    {
      id: 'sig-3', cible: { type: 'profil', id: 'pro-12' }, motif: "Arnaque ou demande d'argent d'avance", auteurCompteId: 'cli-5', date: '2027-02-28T10:00',
      statut: 'compte_suspendu', traitement: { date: '2027-03-02T11:00', par: ID_ADMIN, commentaire: 'Trois clients confirment un acompte encaissé sans travail.' },
    },
  ];

  // ---------- CRM : fiches et rendez-vous issus des demandes acceptées (même règle qu'à l'exécution) ----------
  let crm: EtatCrm = { fiches: [], rendezVous: [], devis: [], factures: [], parametres: [], liensPartage: [] };
  let n = 0;
  const idSeed = (prefixe: string) => `${prefixe}-s${++n}`;
  const acceptees = prestations
    .filter((p) => p.historique.some((h) => h.statut === 'acceptee'))
    .sort((a, b) => a.creeLe.localeCompare(b.creeLe));
  for (const p of acceptees) {
    const c = compte(p.clientCompteId);
    const dateAcceptation = p.historique.find((h) => h.statut === 'acceptee')!.date;
    const res = integrerDemandeAcceptee(
      crm,
      {
        type: 'DemandeAcceptee', demandeId: p.id, proCompteId: p.proCompteId,
        client: { compteId: c.id, nom: c.nom, telephone: c.telephone, commune: c.commune },
        rendezVous: { date: p.datePrevue, commune: p.commune, quartier: p.quartier, repere: p.repere, objet: p.besoin },
      },
      dateAcceptation,
      idSeed,
    );
    crm = res.etat;
    const statutRdv: RendezVous['statut'] = p.statut === 'acceptee' ? 'prevu' : p.statut === 'annulee' ? 'annule' : 'termine';
    crm.rendezVous = crm.rendezVous.map((r) => (r.id === res.rendezVous.id ? { ...r, statut: statutRdv, rappelEnvoye: r.date < maintenant } : r));
    crm.fiches = crm.fiches.map((f) => (f.id === res.fiche.id && f.creeLe > dateAcceptation ? { ...f, creeLe: dateAcceptation } : f));
  }

  // Clients hors plateforme (R9).
  const ficheManuelle = (pro: string, h: { cle: string; nom: string; commune: Commune; n: number; creeLe: string }): FicheClient => ({
    id: `fiche-${h.cle}`, proCompteId: pro, nom: h.nom, telephone: tel(h.n), commune: h.commune, origine: 'manuel',
    accordAtteste: { date: h.creeLe }, demandes: [], creeLe: h.creeLe, majLe: h.creeLe,
  });
  crm.fiches.push(...HORS_PLATEFORME_A.map((h) => ficheManuelle(ID_PRO_A, h)), ...HORS_PLATEFORME_B.map((h) => ficheManuelle(ID_PRO_B, h)));

  const rdv = (id: string, pro: string, ficheId: string, date: string, objet: string, statut: RendezVous['statut'], lieu: string): RendezVous => ({
    id, proCompteId: pro, ficheId, date, dureeMinutes: 60, objet, lieu, statut, rappelEnvoye: date < maintenant,
  });
  crm.rendezVous.push(
    rdv('rdv-h1', ID_PRO_A, 'fiche-h1', '2027-03-15T10:00', 'Remplacement du disjoncteur', 'termine', 'Limete, 7e rue'),
    rdv('rdv-h2a', ID_PRO_A, 'fiche-h2', '2027-03-01T08:00', "Contrôle de l'éclairage de la salle", 'termine', 'Limete, boulevard Lumumba'),
    rdv('rdv-h3', ID_PRO_A, 'fiche-h3', '2027-03-17T09:00', "Éclairage de l'église", 'termine', 'Lemba, Salongo'),
    rdv('rdv-h7', ID_PRO_A, 'fiche-h7', '2027-03-12T14:00', 'Pose de ventilateur', 'annule', 'Lemba, Righini'),
    rdv('rdv-h4', ID_PRO_A, 'fiche-h4', jour(0, '15:00'), "Devis pour l'installation de prises", 'prevu', 'Matete, Mutoto'),
    rdv('rdv-h5', ID_PRO_A, 'fiche-h5', jour(2, '09:00'), 'Pose de lustre', 'prevu', 'Ngaba, Mukulua'),
    rdv('rdv-h6', ID_PRO_A, 'fiche-h6', jour(4, '11:00'), 'Contrôle du tableau électrique', 'prevu', 'Kalamu, rond-point Victoire'),
    rdv('rdv-h2b', ID_PRO_A, 'fiche-h2', jour(7, '10:00'), 'Ajout de spots en terrasse', 'prevu', 'Limete, boulevard Lumumba'),
    rdv('rdv-hb1', ID_PRO_B, 'fiche-hb1', jour(1, '14:00'), 'Remplacement du chauffe-eau', 'prevu', 'Kalamu, Yolo Nord'),
    rdv('rdv-hb2', ID_PRO_B, 'fiche-hb2', '2027-03-11T09:00', 'Lavabo de l\'atelier', 'termine', 'Kasa-Vubu, avenue Kasa-Vubu'),
  );

  // ---------- Devis et factures ----------
  const ficheDe = (pro: string, clientCompteId: string) => crm.fiches.find((f) => f.proCompteId === pro && f.clientCompteId === clientCompteId)!.id;
  const L = (libelle: string, quantite: number, prixUnitaire: number): LigneDocument => ({ libelle, quantite, prixUnitaire });
  const devisListe: Devis[] = [];
  const factures: Facture[] = [];
  const params: ParametresPro[] = [
    { proCompteId: ID_PRO_A, compteurs: {} },
    { proCompteId: ID_PRO_B, compteurs: {} },
  ];
  const numero = (pro: string, type: 'D' | 'F', date: string) => {
    const p = params.find((x) => x.proCompteId === pro)!;
    const cle = `${type}-${date.slice(0, 4)}`;
    p.compteurs[cle] = (p.compteurs[cle] ?? 0) + 1;
    return `${cle}-${String(p.compteurs[cle]).padStart(4, '0')}`;
  };
  const D = (
    cle: string, pro: string, ficheId: string, objet: string, devise: Devise, lignes: LigneDocument[], creeLe: string,
    statut: Devis['statut'], par: 'client' | 'pro' = 'pro', facture?: { le: string; encaisseLe?: string },
  ) => {
    const d: Devis = {
      id: `devis-${cle}`, proCompteId: pro, numero: numero(pro, 'D', creeLe), ficheId, objet, lignes, devise, statut, creeLe,
      envoyeLe: statut === 'brouillon' ? undefined : ajouterHeures(creeLe, 1),
      reponse: statut === 'accepte' || statut === 'refuse' ? { date: ajouterHeures(creeLe, 20), par } : undefined,
    };
    devisListe.push(d);
    if (facture) {
      const fiche = crm.fiches.find((f) => f.id === ficheId)!;
      const proC = compte(pro);
      const f: Facture = {
        id: `fact-${cle}`, proCompteId: pro, numero: numero(pro, 'F', facture.le), ficheId, devisId: d.id, objet, lignes: lignes.map((l) => ({ ...l })),
        devise, total: totalLignes(lignes), emiseLe: facture.le,
        emetteur: { nom: proC.nom, telephone: proC.telephone, commune: proC.commune },
        client: { nom: fiche.nom, telephone: fiche.telephone, commune: fiche.commune },
        encaisseLe: facture.encaisseLe,
      };
      d.factureId = f.id;
      factures.push(f);
    }
  };

  const A = ID_PRO_A;
  D('a01', A, 'fiche-h2', 'Éclairage de la salle du restaurant', 'USD', [L('Spot LED encastrable', 12, 8), L("Main-d'œuvre", 1, 120)], '2026-12-07T10:00', 'accepte', 'pro', { le: '2026-12-10T16:00', encaisseLe: '2026-12-15T12:00' });
  D('a02', A, ficheDe(A, 'cli-2'), 'Réparation des prises de la cuisine', 'CDF', [L('Prise murale', 3, 7000), L("Main-d'œuvre", 1, 64000)], '2026-11-14T15:00', 'accepte', 'client', { le: '2026-12-18T09:00', encaisseLe: '2026-12-20T10:00' });
  D('a03', A, 'fiche-h1', 'Remplacement du disjoncteur général', 'CDF', [L('Disjoncteur 40 A', 1, 75000), L("Main-d'œuvre", 1, 45000)], '2027-01-08T10:00', 'accepte', 'pro', { le: '2027-01-12T17:00', encaisseLe: '2027-01-14T09:00' });
  D('a04', A, ficheDe(A, 'cli-6'), 'Mise aux normes du tableau électrique', 'USD', [L('Tableau 12 modules', 1, 140), L('Disjoncteurs divisionnaires', 8, 12.5), L("Main-d'œuvre", 1, 100)], '2027-01-20T10:00', 'accepte', 'client', { le: '2027-01-25T18:00', encaisseLe: '2027-02-03T10:00' });
  D('a05', A, 'fiche-h3', "Éclairage de l'église", 'USD', [L('Projecteur LED 50 W', 6, 45), L("Main-d'œuvre", 1, 180)], '2027-02-05T10:00', 'accepte', 'pro', { le: '2027-02-10T16:00', encaisseLe: '2027-02-28T11:00' });
  D('a06', A, ficheDe(A, 'cli-7'), 'Raccordement du compteur', 'CDF', [L('Câble 10 mm² (mètre)', 10, 3500), L("Main-d'œuvre", 1, 30000)], '2027-02-11T10:00', 'accepte', 'client', { le: '2027-02-15T15:00', encaisseLe: '2027-03-02T09:00' });
  D('a07', A, 'fiche-h6', 'Contrôle et réparation de la vitrine réfrigérée', 'USD', [L('Diagnostic', 1, 30), L('Remplacement du câblage', 1, 150)], '2027-03-03T10:00', 'accepte', 'pro', { le: '2027-03-08T10:00' });
  D('a08', A, ficheDe(A, 'cli-2'), 'Remplacement de la prise du salon', 'CDF', [L('Prise renforcée', 1, 15000), L("Main-d'œuvre", 1, 80000)], '2027-03-06T12:00', 'accepte', 'client', { le: '2027-03-08T14:00', encaisseLe: '2027-03-10T09:00' });
  D('a09', A, 'fiche-h5', 'Pose de lustre et de deux appliques', 'CDF', [L('Pose de lustre', 1, 60000), L("Pose d'applique", 2, 25000), L('Fournitures', 1, 40000)], '2027-03-18T10:00', 'envoye');
  D('a10', A, ficheDe(A, 'cli-6'), 'Ajout de prises dans le bureau', 'USD', [L('Prise double', 6, 9), L('Goulotte (mètre)', 15, 2), L("Main-d'œuvre", 1, 70)], '2027-03-20T10:00', 'envoye');
  D('a11', A, 'fiche-h4', 'Installation de prises dans la boutique', 'CDF', [L('Prise murale', 8, 7000), L("Main-d'œuvre", 1, 90000)], '2027-03-11T10:00', 'refuse', 'pro');
  D('a12', A, 'fiche-h8', 'Changement des interrupteurs', 'CDF', [L('Interrupteur', 5, 6000), L("Main-d'œuvre", 1, 40000)], '2027-03-19T10:00', 'accepte', 'pro');
  D('a13', A, 'fiche-h9', "Éclairage de l'atelier de couture", 'USD', [L('Réglette LED 120 cm', 6, 18), L("Main-d'œuvre", 1, 90)], '2027-03-21T16:00', 'brouillon');
  const B = ID_PRO_B;
  D('b01', B, ficheDe(B, 'cli-2'), "Réparation de la fuite sous l'évier", 'CDF', [L('Siphon', 1, 18000), L("Main-d'œuvre", 1, 35000)], '2027-01-16T12:00', 'accepte', 'client', { le: '2027-01-17T10:00', encaisseLe: '2027-01-17T10:00' });
  D('b02', B, 'fiche-hb1', 'Remplacement du chauffe-eau', 'USD', [L('Chauffe-eau 80 L', 1, 160), L("Main-d'œuvre", 1, 40)], '2027-03-18T10:00', 'envoye');

  // R19 : Olivier Kasongo a demandé une modification du devis des prises du bureau ; Patrick Mbuyi doit créer la version 2.
  const a10 = devisListe.find((d) => d.id === 'devis-a10')!;
  a10.statut = 'modification_demandee';
  a10.reponse = { date: '2027-03-21T09:10', par: 'client' };
  a10.modification = { commentaire: 'Pouvez-vous remplacer la goulotte par des prises encastrées ? Je préfère ne pas voir de câbles au mur.', date: '2027-03-21T09:10', par: 'client' };
  crm.devis = devisListe;
  crm.factures = factures;
  crm.parametres = params;
  // R15 : un lien de partage déjà expiré (facture envoyée en décembre), pour montrer ce cas sans manipulation.
  crm.liensPartage = [
    { jeton: 'exp1r3d3m0aa', type: 'facture', documentId: 'fact-a01', proCompteId: A, creeLe: '2026-12-10T17:00', expireLe: '2026-12-17T17:00' },
  ];
  params.find((p) => p.proCompteId === A)!.immatriculation = undefined;

  // Copies côté client des documents transmis par le CRM (comme le feraient les événements).
  const documentsRecus: DocumentPartage[] = [];
  for (const d of devisListe) {
    const fiche = crm.fiches.find((f) => f.id === d.ficheId)!;
    if (!fiche.clientCompteId || d.statut === 'brouillon') continue;
    documentsRecus.push({
      id: d.id, type: 'devis', numero: d.numero, proCompteId: d.proCompteId, proNom: compte(d.proCompteId).nom, clientCompteId: fiche.clientCompteId,
      lignes: d.lignes, devise: d.devise, total: totalLignes(d.lignes), date: d.envoyeLe ?? d.creeLe, statut: d.statut,
    });
  }
  for (const f of factures) {
    const fiche = crm.fiches.find((x) => x.id === f.ficheId)!;
    if (!fiche.clientCompteId) continue;
    documentsRecus.push({
      id: f.id, type: 'facture', numero: f.numero, proCompteId: f.proCompteId, proNom: f.emetteur.nom, clientCompteId: fiche.clientCompteId,
      lignes: f.lignes, devise: f.devise, total: f.total, date: f.emiseLe, statut: f.encaisseLe ? 'encaissee' : 'emise',
    });
  }

  // ---------- Messagerie (FP14) : 6 conversations cohérentes avec les demandes et devis ----------
  const photo = (id: string, nom: string): PhotoJointe => ({ id, source: 'exemple', nom });
  type Item = { date: string; de: Acteur; texte?: string; photos?: PhotoJointe[] } | { date: string; etape: EtapeConversation };
  const E = (date: string, nature: EtapeConversation['nature'], type: 'demande' | 'devis', id: string, detail: string): Item => ({ date, etape: { nature, cible: { type, id }, detail } });
  const M = (date: string, de: Acteur, texte: string, photos?: PhotoJointe[]): Item => ({ date, de, texte, photos });
  /** nonLus : nombre de messages de l'autre que chacun n'a pas encore vus. */
  const conversation = (client: string, pro: string, items: Item[], nonLus: Partial<Record<Acteur, number>> = {}): Conversation => {
    const id = idConversation(client, pro);
    const messages: MessageConversation[] = [...items]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((it, i) => {
        const base = { id: `msg-${id}-${i + 1}`, cle: `seed-${id}-${i + 1}`, date: it.date };
        return 'etape' in it ? { ...base, auteur: 'etape' as const, etape: it.etape } : { ...base, auteur: it.de, texte: it.texte, photos: it.photos };
      });
    const lu = (cote: Acteur) => {
      const k = nonLus[cote] ?? 0;
      if (!k) return messages.length;
      const positions = messages.map((m, i) => (m.auteur !== cote && m.auteur !== 'etape' ? i : -1)).filter((i) => i >= 0);
      return positions[positions.length - k];
    };
    return { id, clientCompteId: client, proCompteId: pro, creeLe: messages[0].date, messages, lus: { client: lu('client'), pro: lu('pro') }, bloquePar: [] };
  };
  const num = (id: string) => devisListe.find((d) => d.id === id)!.numero;
  const conversations: Conversation[] = [
    // 1. Photos, pas encore de demande : Mireille et la plombière Grâce Nsimba.
    conversation(ID_CLIENT_DEMO, ID_PRO_B, [
      M('2027-03-21T18:40', 'client', "Bonsoir Madame, j'ai une fuite sous l'évier de la cuisine depuis ce matin. Voici une photo.", [photo('ph-c1-1', 'fuite-eau')]),
      M('2027-03-21T19:05', 'pro', "Bonsoir. D'après la photo, c'est sans doute le joint du siphon. Fermez le robinet sous l'évier en attendant."),
      M('2027-03-21T19:12', 'client', "Merci. Vous pourriez passer quand, et à peu près combien ?"),
      M('2027-03-22T07:50', 'pro', "Je peux venir mercredi matin vers 9 h, à Lemba. Comptez entre 20 000 et 35 000 FC selon la pièce. Envoyez-moi la demande si ça vous va."),
    ], { client: 1 }),
    // 2. Devis en cours de modification : Olivier Kasongo et Patrick Mbuyi.
    conversation('cli-6', ID_PRO_A, [
      M('2027-03-17T10:30', 'client', "Bonjour, il me faut 6 prises dans mon bureau à la Gombe. Vous êtes disponible cette semaine ?"),
      M('2027-03-17T10:50', 'pro', "Bonjour, oui. Je peux venir mardi 23 à 10 h. Envoyez la demande et je vous fais un devis."),
      E('2027-03-17T11:00', 'demande_envoyee', 'demande', 'dem-a8', 'Ajout de prises dans le bureau'),
      E('2027-03-17T14:00', 'demande_acceptee', 'demande', 'dem-a8', 'Ajout de prises dans le bureau'),
      E('2027-03-20T11:00', 'devis_envoye', 'devis', 'devis-a10', num('devis-a10')),
      E('2027-03-21T09:10', 'modification_demandee', 'devis', 'devis-a10', num('devis-a10')),
      M('2027-03-21T09:12', 'client', 'Je vous ai demandé une modification : je préfère des prises encastrées, sans goulotte.'),
    ], { pro: 1 }),
    // 3. Messages non lus : Hervé Tshibangu écrit à Patrick Mbuyi, photo à l'appui, puis envoie sa demande.
    conversation('cli-4', ID_PRO_A, [
      M('2027-03-21T17:55', 'client', 'Bonsoir, plusieurs prises du salon ne marchent plus, et celle-ci a noirci.', [photo('ph-c3-1', 'prise-abimee')]),
      M('2027-03-21T18:05', 'pro', "Bonsoir. Ne branchez plus rien sur cette prise. Je peux passer jeudi après-midi."),
      M('2027-03-21T18:15', 'client', "D'accord pour jeudi 14 h. J'envoie la demande."),
      E('2027-03-21T18:20', 'demande_envoyee', 'demande', 'dem-a9', 'Plusieurs prises ne marchent plus dans le salon'),
      M('2027-03-22T08:30', 'client', "Bonjour, vous avez vu ma demande ? Le quartier est Matonge, en face de la pharmacie."),
      M('2027-03-22T08:40', 'client', 'Merci de me confirmer, je dois prévenir mon bailleur.'),
    ], { pro: 2 }),
    // 4. Conversation signalée : demande d'argent d'avance (arnaque).
    conversation('cli-7', 'pro-19', [
      M('2027-03-21T13:10', 'client', "Bonjour, mon robinet de la cour fuit. Vous intervenez à Masina ?"),
      M('2027-03-21T13:30', 'pro', "Oui maman. Envoyez d'abord 20 dollars par mobile money pour le déplacement, sinon je ne viens pas."),
      M('2027-03-21T13:45', 'client', "On m'a dit de ne jamais payer d'avance. Je préfère payer après le travail."),
      M('2027-03-21T14:00', 'pro', "Alors cherchez quelqu'un d'autre. Sans avance pas de travail."),
    ]),
    // 5. Demande acceptée et nouveau message non lu : Mireille et le plombier Blaise Makiese.
    conversation(ID_CLIENT_DEMO, 'pro-6', [
      M('2027-03-13T07:40', 'client', 'Bonjour, le robinet de la cuisine goutte jour et nuit. Vous pouvez passer ?'),
      E('2027-03-13T08:00', 'demande_envoyee', 'demande', 'dem-m3', 'Robinet de la cuisine qui goutte'),
      E('2027-03-13T11:00', 'demande_acceptee', 'demande', 'dem-m3', 'Robinet de la cuisine qui goutte'),
      M('2027-03-13T11:05', 'pro', "Bonjour Madame, je viens le 18 à 11 h. Le changement du robinet coûte environ 25 000 FC, pièce comprise."),
      M('2027-03-21T19:30', 'pro', "Je n'ai pas pu venir le 18 à cause de la pluie, toutes mes excuses. Je peux passer mercredi 24 à 10 h ?"),
    ], { client: 1 }),
    // 6. Historique complet : Didier Mukendi et Patrick Mbuyi, du message à la prestation confirmée.
    conversation('cli-2', ID_PRO_A, [
      M('2027-03-02T07:30', 'client', 'Bonjour Patrick, la prise du salon chauffe encore. Vous pouvez repasser ?'),
      M('2027-03-02T07:40', 'pro', 'Bonjour Didier, oui. Samedi 6 à 9 h, ça vous va ?'),
      E('2027-03-02T07:45', 'demande_envoyee', 'demande', 'dem-a7', 'Prise du salon qui chauffe'),
      E('2027-03-02T10:45', 'demande_acceptee', 'demande', 'dem-a7', 'Prise du salon qui chauffe'),
      E('2027-03-06T13:00', 'devis_envoye', 'devis', 'devis-a08', num('devis-a08')),
      E('2027-03-07T08:00', 'devis_accepte', 'devis', 'devis-a08', num('devis-a08')),
      E('2027-03-07T11:00', 'prestation_confirmee', 'demande', 'dem-a7', 'Prise du salon qui chauffe'),
      M('2027-03-07T11:05', 'client', 'Tout marche bien, merci.'),
    ]),
  ];
  prestations.find((p) => p.id === 'dem-a9')!.photos = [photo('ph-c3-1', 'prise-abimee')];
  signalements.push({
    id: 'sig-4', cible: { type: 'conversation', id: idConversation('cli-7', 'pro-19') }, motif: "Arnaque ou demande d'argent d'avance",
    auteurCompteId: 'cli-7', date: '2027-03-21T14:10', statut: 'ouvert',
  });
  // R21 : Grâce Nsimba accepte d'être relancée sur WhatsApp avant d'accepter une demande ; Patrick Mbuyi non.
  const preferencesRelance: PreferenceRelance[] = [
    { compteId: ID_PRO_B, avantAcceptation: true, date: '2026-12-01T10:00' },
    { compteId: ID_PRO_A, avantAcceptation: false, date: '2026-12-01T10:00' },
  ];

  // ---------- Socle : notifications, boîte d'envoi ----------
  const notifications: Notification[] = [
    { id: 'notif-s1', compteId: A, texte: 'Nouvelle demande de Hervé Tshibangu : Plusieurs prises ne marchent plus dans le salon', lien: '/espace-pro/demandes/dem-a9', date: '2027-03-21T18:20', lue: false },
    { id: 'notif-s2', compteId: ID_CLIENT_DEMO, texte: 'Jonathan Kalonji a déclaré la prestation réalisée. Confirmez-la pour pouvoir donner votre avis.', lien: '/mes-demandes/dem-m2', date: '2027-03-20T13:00', lue: false },
    { id: 'notif-s3', compteId: 'pro-10', texte: "Votre dossier est refusé. Motif : Pièce d'identité illisible : merci d'envoyer une photo nette de la carte d'électeur.", lien: '/espace-pro/verification', date: '2027-03-02T16:00', lue: false },
  ];
  const boiteEnvoi: MessageSimule[] = [
    { id: 'msg-s1', canal: 'sms', sens: 'sortant', de: tel(999), a: tel(13), objet: 'Code de vérification Servisûr', corps: 'Servisûr : votre code est 482913. Il est valable 10 minutes. Ne le communiquez à personne.', date: '2027-02-26T16:01' },
    { id: 'msg-s2', canal: 'sms', sens: 'sortant', de: tel(999), a: tel(3), objet: 'Code de vérification Servisûr', corps: 'Servisûr : votre code est 731205. Il est valable 10 minutes. Ne le communiquez à personne.', date: '2026-11-02T08:06' },
  ];

  const socle: EtatSocle = {
    comptes,
    sessionCompteId: ID_CLIENT_DEMO,
    horloge: maintenant,
    enLigne: true,
    fileAttente: [],
    boiteEnvoi,
    notifications,
    journal: [],
    brouillons: {},
    tentativesDoublon: [{ id: 'dbl-s1', telephone: tel(29), nom: 'Dieudonné E.', date: '2027-03-15T21:10', compteExistantId: 'pro-19' }],
  };
  const marketplace: EtatMarketplace = { profils, prestations, avis, signalements, documentsRecus, conversations, preferencesRelance };

  return { sequence: SEQUENCE_INITIALE, tranches: { socle, marketplace, crm } };
}
