import { describe, expect, it } from 'vitest';
import { EvenementDe } from '../../socle/evenements';
import { Devis, EtatCrm, Facture } from '../modeles';
import { filtrerPourPro, lirePourPro } from './acces';
import { devisAttendReponse, devisPeutPasser, devisVersFacture, encaisser, nouvelleVersion, peutCreerVersion, prochainNumero, totalLignes, verifierLignes } from './documents';
import { integrerDemandeAcceptee, verifierAjoutManuel } from './fiches';
import { rappelsDus, semaine } from './planning';
import { revenusParMois, totauxParDevise } from './revenus';

const vide = (): EtatCrm => ({ fiches: [], rendezVous: [], devis: [], factures: [], parametres: [], liensPartage: [] });
let compteur = 0;
const id = (p: string) => `${p}-${++compteur}`;
const acceptee = (demandeId: string, pro: string, telephone = '+243000000002'): EvenementDe<'DemandeAcceptee'> => ({
  type: 'DemandeAcceptee',
  demandeId,
  proCompteId: pro,
  client: { compteId: 'cli-2', nom: 'Didier', telephone, commune: 'Limete' },
  rendezVous: { date: '2027-03-25T10:00', commune: 'Limete', quartier: 'Kingabwa', repere: 'Église', objet: 'Prises' },
});
const T = '2027-03-22T09:00';

describe('Demande acceptée vers CRM (FP13, R7, R8)', () => {
  it('crée la fiche et le rendez-vous chez le bon professionnel', () => {
    const r = integrerDemandeAcceptee(vide(), acceptee('d1', 'A'), T, id);
    expect(r.issue).toBe('creee');
    expect(r.etat.fiches).toHaveLength(1);
    expect(r.etat.fiches[0]).toMatchObject({ proCompteId: 'A', origine: 'marketplace', clientCompteId: 'cli-2', demandes: ['d1'] });
    expect(r.etat.rendezVous).toHaveLength(1);
    expect(r.etat.rendezVous[0]).toMatchObject({ proCompteId: 'A', demandeId: 'd1', statut: 'prevu', lieu: 'Limete, Kingabwa, Église' });
  });

  it('accepter deux fois la même demande ne crée qu\'une fiche et qu\'un rendez-vous', () => {
    const r1 = integrerDemandeAcceptee(vide(), acceptee('d1', 'A'), T, id);
    const r2 = integrerDemandeAcceptee(r1.etat, acceptee('d1', 'A'), T, id);
    expect(r2.issue).toBe('deja_traitee');
    expect(r2.etat.fiches).toHaveLength(1);
    expect(r2.etat.rendezVous).toHaveLength(1);
    expect(r2.etat).toBe(r1.etat);
  });

  it('si le numéro est déjà dans le fichier du professionnel, la fiche existante est complétée', () => {
    const r1 = integrerDemandeAcceptee(vide(), acceptee('d1', 'A'), T, id);
    const r2 = integrerDemandeAcceptee(r1.etat, acceptee('d2', 'A', '+243 000 000 002'), T, id);
    expect(r2.issue).toBe('completee');
    expect(r2.etat.fiches).toHaveLength(1);
    expect(r2.etat.fiches[0].demandes).toEqual(['d1', 'd2']);
    expect(r2.etat.rendezVous).toHaveLength(2);
  });

  it('un même client chez A et chez B donne deux fiches indépendantes (R7)', () => {
    const r1 = integrerDemandeAcceptee(vide(), acceptee('d1', 'A'), T, id);
    const r2 = integrerDemandeAcceptee(r1.etat, acceptee('d2', 'B'), T, id);
    expect(r2.issue).toBe('creee');
    expect(r2.etat.fiches).toHaveLength(2);
    const [fa, fb] = r2.etat.fiches;
    expect(fa.id).not.toBe(fb.id);
    expect(filtrerPourPro(r2.etat.fiches, 'A')).toEqual([fa]);
    expect(filtrerPourPro(r2.etat.fiches, 'B')).toEqual([fb]);
  });
});

describe('Cloisonnement entre professionnels (R7, FA8)', () => {
  const r = integrerDemandeAcceptee(vide(), acceptee('d1', 'A'), T, id);
  const fiche = r.etat.fiches[0];
  const devis: Devis = { id: 'dv1', proCompteId: 'A', numero: 'D-2027-0001', ficheId: fiche.id, objet: 'x', lignes: [], devise: 'CDF', statut: 'brouillon', creeLe: T };

  it('B ne peut lire ni la fiche, ni le devis, ni le rendez-vous de A', () => {
    expect(lirePourPro(r.etat.fiches, fiche.id, 'B')).toEqual({ statut: 'refuse' });
    expect(lirePourPro([devis], 'dv1', 'B')).toEqual({ statut: 'refuse' });
    expect(lirePourPro(r.etat.rendezVous, r.rendezVous.id, 'B')).toEqual({ statut: 'refuse' });
  });

  it('un visiteur ou un client non plus', () => {
    expect(lirePourPro(r.etat.fiches, fiche.id, undefined)).toEqual({ statut: 'refuse' });
    expect(filtrerPourPro(r.etat.fiches, undefined)).toEqual([]);
  });

  it('A lit ses propres données', () => {
    expect(lirePourPro(r.etat.fiches, fiche.id, 'A')).toEqual({ statut: 'ok', valeur: fiche });
    expect(lirePourPro(r.etat.fiches, 'inconnu', 'A')).toEqual({ statut: 'introuvable' });
  });
});

describe('Client hors plateforme (R9)', () => {
  it('exige nom, téléphone, commune et attestation, et refuse un numéro déjà dans le fichier', () => {
    const e = verifierAjoutManuel(vide(), 'A', { nom: '', telephone: '12', commune: '', accord: false });
    expect(Object.keys(e).sort()).toEqual(['accord', 'commune', 'nom', 'telephone']);
    const r = integrerDemandeAcceptee(vide(), acceptee('d1', 'A'), T, id);
    expect(verifierAjoutManuel(r.etat, 'A', { nom: 'Didier', telephone: '+243000000002', commune: 'Limete', accord: true }).telephone).toBeDefined();
    expect(verifierAjoutManuel(r.etat, 'B', { nom: 'Didier', telephone: '+243000000002', commune: 'Limete', accord: true })).toEqual({});
  });
});

describe('Devis et factures (FP8, R10, R11, R14)', () => {
  it('numérotation automatique propre à chaque professionnel et à chaque année', () => {
    const pa = { proCompteId: 'A', compteurs: {} };
    const n1 = prochainNumero(pa, 'D', T);
    const n2 = prochainNumero(n1.params, 'D', T);
    const f1 = prochainNumero(n2.params, 'F', T);
    const pb = prochainNumero({ proCompteId: 'B', compteurs: {} }, 'D', T);
    const an = prochainNumero(n2.params, 'D', '2028-01-02T10:00');
    expect([n1.numero, n2.numero, f1.numero, pb.numero, an.numero]).toEqual(['D-2027-0001', 'D-2027-0002', 'F-2027-0001', 'D-2027-0001', 'D-2028-0001']);
  });

  it('cycle du devis : brouillon -> envoyé -> accepté ou refusé, rien d\'autre', () => {
    expect(devisPeutPasser('brouillon', 'envoye')).toBe(true);
    expect(devisPeutPasser('brouillon', 'accepte')).toBe(false);
    expect(devisPeutPasser('envoye', 'accepte')).toBe(true);
    expect(devisPeutPasser('envoye', 'refuse')).toBe(true);
    expect(devisPeutPasser('accepte', 'refuse')).toBe(false);
    expect(devisPeutPasser('refuse', 'accepte')).toBe(false);
  });

  const lignes = [{ libelle: 'Prise', quantite: 3, prixUnitaire: 7000 }, { libelle: "Main-d'œuvre", quantite: 1, prixUnitaire: 64000 }];
  const devis: Devis = { id: 'dv', proCompteId: 'A', numero: 'D-2027-0001', ficheId: 'f', objet: 'Prises', lignes, devise: 'CDF', statut: 'accepte', creeLe: T };
  const emetteur = { nom: 'Patrick', telephone: '+243000000011', commune: 'Limete' as const, immatriculation: '  ' };
  const client = { nom: 'Didier', telephone: '+243000000002', commune: 'Limete' as const };

  it('un devis accepté devient une facture sans ressaisie, immatriculation facultative', () => {
    const f = devisVersFacture(devis, 'f1', 'F-2027-0001', T, emetteur, client);
    expect(f).toMatchObject({ devisId: 'dv', objet: 'Prises', devise: 'CDF', total: 85000, lignes });
    expect(f.lignes).not.toBe(devis.lignes);
    expect(f.emetteur.immatriculation).toBeUndefined();
  });

  it('un devis non accepté ou déjà facturé ne devient pas une facture', () => {
    expect(() => devisVersFacture({ ...devis, statut: 'envoye' }, 'f', 'F', T, emetteur, client)).toThrow();
    expect(() => devisVersFacture({ ...devis, factureId: 'f0' }, 'f', 'F', T, emetteur, client)).toThrow();
  });

  it('l\'encaissement se déclare une seule fois', () => {
    const f = devisVersFacture(devis, 'f1', 'F-2027-0001', T, emetteur, client);
    const g = encaisser(f, T);
    expect(g.encaisseLe).toBe(T);
    expect(() => encaisser(g, T)).toThrow();
  });

  it('contrôle des lignes et total', () => {
    expect(verifierLignes([])).not.toBeNull();
    expect(verifierLignes([{ libelle: '', quantite: 1, prixUnitaire: 1 }])).not.toBeNull();
    expect(verifierLignes([{ libelle: 'x', quantite: 0, prixUnitaire: 1 }])).not.toBeNull();
    expect(verifierLignes(lignes)).toBeNull();
    expect(totalLignes([{ libelle: 'x', quantite: 3, prixUnitaire: 12.5 }])).toBe(37.5);
  });
});

describe('Revenus (FP9, R12)', () => {
  const f = (devise: 'CDF' | 'USD', total: number, emiseLe: string, encaisseLe?: string) => ({ devise, total, emiseLe, encaisseLe }) as Facture;
  const factures = [f('CDF', 100000, '2027-02-10T10:00', '2027-03-01T10:00'), f('USD', 200, '2027-02-11T10:00'), f('CDF', 50000, '2027-03-05T10:00')];

  it('facturé par mois d\'émission, encaissé par mois d\'encaissement, une devise à la fois', () => {
    expect(revenusParMois(factures, 'CDF')).toEqual([
      { mois: '2027-03', facture: 50000, encaisse: 100000 },
      { mois: '2027-02', facture: 100000, encaisse: 0 },
    ]);
    expect(revenusParMois(factures, 'USD')).toEqual([{ mois: '2027-02', facture: 200, encaisse: 0 }]);
  });

  it('les totaux CDF et USD ne sont jamais additionnés', () => {
    expect(totauxParDevise(factures)).toEqual({
      CDF: { facture: 150000, encaisse: 100000, aEncaisser: 50000 },
      USD: { facture: 200, encaisse: 0, aEncaisser: 200 },
    });
  });
});

describe('Planning et rappel la veille (FP7)', () => {
  const rdv = (idr: string, date: string, statut: 'prevu' | 'termine' = 'prevu', rappelEnvoye = false) => ({
    id: idr, proCompteId: 'A', ficheId: 'f', date, dureeMinutes: 60, objet: 'x', lieu: 'y', statut, rappelEnvoye,
  });

  it('rappelle les rendez-vous prévus le lendemain, une seule fois', () => {
    const rdvs = [rdv('demain', '2027-03-23T10:00'), rdv('apres', '2027-03-24T10:00'), rdv('deja', '2027-03-23T11:00', 'prevu', true), rdv('clos', '2027-03-23T12:00', 'termine')];
    expect(rappelsDus(rdvs, T).map((r) => r.id)).toEqual(['demain']);
  });

  it('la semaine va du lundi au dimanche', () => {
    const s = semaine([rdv('r', '2027-03-24T10:00')], '2027-03-26T09:00');
    expect(s.map((j) => j.jour.slice(0, 10))).toEqual(['2027-03-22', '2027-03-23', '2027-03-24', '2027-03-25', '2027-03-26', '2027-03-27', '2027-03-28']);
    expect(s[2].rdvs).toHaveLength(1);
  });
});


describe('Versions du devis (R19)', () => {
  const v1 = {
    id: 'dv1', proCompteId: 'A', numero: 'D-2027-0001', ficheId: 'f', objet: 'Prises', devise: 'CDF' as const,
    lignes: [{ libelle: 'Prise', quantite: 2, prixUnitaire: 7000 }], statut: 'envoye' as const, creeLe: '2027-03-20T10:00',
  };

  it('envoyé : modification possible ; modification demandée : plus aucune réponse', () => {
    expect(devisPeutPasser('envoye', 'modification_demandee')).toBe(true);
    expect(devisPeutPasser('modification_demandee', 'accepte')).toBe(false);
    expect(devisPeutPasser('modification_demandee', 'refuse')).toBe(false);
  });

  it('nouvelle version : même numéro, version 2, l\'ancienne remplacée ne peut plus être acceptée', () => {
    expect(() => nouvelleVersion(v1, 'dv1-v2', '2027-03-21T10:00')).toThrow();
    const { ancienne, nouvelle } = nouvelleVersion({ ...v1, statut: 'modification_demandee' }, 'dv1-v2', '2027-03-21T10:00');
    expect(nouvelle).toMatchObject({ numero: 'D-2027-0001', version: 2, remplaceId: 'dv1', statut: 'brouillon' });
    expect(nouvelle.lignes).toEqual(v1.lignes);
    expect(nouvelle.lignes).not.toBe(v1.lignes);
    expect(ancienne.remplacePar).toBe('dv1-v2');
    expect(peutCreerVersion(ancienne)).toBe(false);
    expect(devisAttendReponse({ statut: 'envoye', remplacePar: 'dv1-v2' })).toBe(false);
  });
});
