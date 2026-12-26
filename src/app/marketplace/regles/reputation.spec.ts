import { describe, expect, it } from 'vitest';
import { Avis, Prestation, StatutPrestation } from '../modeles';
import { calculerReputation, estVerifie, verifierAvis } from './reputation';
import { rechercher, proximite } from './recherche';
import { photosEnDouble, delaiDossier, delaiSignalement, motifValide } from './moderation';
import { COMMUNES, VOISINAGES_A_CONFIRMER, VOISINAGES_SOURCES, voisines } from '../../socle/referentiel/communes';

const p = (id: string, statut: StatutPrestation, pro = 'pro', client = 'c'): Prestation => ({
  id, clientCompteId: client, proCompteId: pro, metier: 'electricien', besoin: 'x', datePrevue: '2027-03-01T10:00',
  commune: 'Lemba', quartier: 'q', repere: '', statut, historique: [], creeLe: '2027-02-01T10:00',
});
const a = (id: string, prestationId: string, note: number, retire = false, pro = 'pro'): Avis => ({
  id, prestationId, proCompteId: pro, clientCompteId: 'c', note, date: '2027-03-02T10:00', retire,
});

describe('Réputation (R4, R5, FA12)', () => {
  it('ne compte que les prestations confirmées et les avis non retirés', () => {
    const prestations = [p('1', 'confirmee'), p('2', 'confirmee'), p('3', 'realisee'), p('4', 'acceptee'), p('5', 'confirmee', 'autre')];
    const avis = [a('a1', '1', 5), a('a2', '2', 4), a('a3', '3', 1), a('a5', '5', 1, false, 'autre')];
    expect(calculerReputation('pro', prestations, avis)).toEqual({ note: 4.5, nbAvis: 2, nbConfirmees: 2 });
    expect(calculerReputation('pro', prestations, [a('a1', '1', 5, true)])).toEqual({ note: null, nbAvis: 0, nbConfirmees: 2 });
  });

  it('un avis exige une prestation confirmée, par son client, une seule fois, note de 1 à 5', () => {
    expect(verifierAvis(p('1', 'realisee'), [], 'c', 5)).toEqual({ ok: false, raison: 'non_confirmee' });
    expect(verifierAvis(p('1', 'acceptee'), [], 'c', 5)).toEqual({ ok: false, raison: 'non_confirmee' });
    expect(verifierAvis(p('1', 'confirmee'), [], 'autre', 5)).toEqual({ ok: false, raison: 'pas_votre_prestation' });
    expect(verifierAvis(p('1', 'confirmee'), [a('x', '1', 3)], 'c', 5)).toEqual({ ok: false, raison: 'deja_note' });
    expect(verifierAvis(p('1', 'confirmee'), [], 'c', 0)).toEqual({ ok: false, raison: 'note_invalide' });
    expect(verifierAvis(p('1', 'confirmee'), [], 'c', 6)).toEqual({ ok: false, raison: 'note_invalide' });
    expect(verifierAvis(p('1', 'confirmee'), [], 'c', 1)).toEqual({ ok: true });
  });

  it('badge vérifié = numéro confirmé par WhatsApp ET dossier validé (R6)', () => {
    const dossier = (statut: 'valide' | 'en_attente') => ({ dossier: { statut, justificatifs: [], historique: [] } });
    expect(estVerifie({ telephoneConfirme: true }, dossier('valide'))).toBe(true);
    expect(estVerifie({ telephoneConfirme: false }, dossier('valide'))).toBe(false);
    expect(estVerifie({ telephoneConfirme: true }, dossier('en_attente'))).toBe(false);
  });
});

describe('Recherche par proximité (FP1)', () => {
  const c = (compteId: string, commune: (typeof COMMUNES)[number], verifie = true, note: number | null = 4) => ({
    compteId, metiers: ['electricien' as const], commune, zones: [], verifie, note, nbConfirmees: 1,
  });

  it('trie même commune, puis communes voisines, puis les autres', () => {
    const res = rechercher([c('loin', 'Maluku'), c('voisin', 'Limete'), c('ici', 'Lemba', false, null)], 'electricien', 'Lemba');
    expect(res.map((r) => r.compteId)).toEqual(['ici', 'voisin', 'loin']);
    expect(res.map((r) => r.proximite)).toEqual(['meme_commune', 'voisine', 'autre']);
  });

  it('une zone d\'intervention compte comme la même commune', () => {
    expect(proximite('Lemba', { commune: 'Gombe', zones: ['Lemba'] })).toBe('meme_commune');
  });

  it('filtre par métier', () => {
    const plombier = { ...c('p', 'Lemba'), metiers: ['plombier' as const] };
    expect(rechercher([plombier, c('e', 'Lemba')], 'electricien', 'Lemba').map((r) => r.compteId)).toEqual(['e']);
  });

  it('la table des voisinages couvre les 24 communes, sans doublon ni boucle, et elle est symétrique', () => {
    expect(COMMUNES.length).toBe(24);
    const paires = [...VOISINAGES_SOURCES, ...VOISINAGES_A_CONFIRMER].map(([x, y]) => [x, y].sort().join('|'));
    expect(new Set(paires).size).toBe(paires.length);
    for (const commune of COMMUNES) {
      expect(voisines(commune).size, commune).toBeGreaterThan(0);
      expect(voisines(commune).has(commune)).toBe(false);
      for (const v of voisines(commune)) expect(voisines(v).has(commune)).toBe(true);
    }
  });
});

describe('Modération (FP11, FP12, FA11)', () => {
  it('48 h ouvrées : un dossier soumis le vendredi à 15 h expire le mardi à 15 h', () => {
    expect(delaiDossier('2027-03-19T15:00', '2027-03-19T15:00').echeance).toBe('2027-03-23T15:00');
    expect(delaiDossier('2027-03-19T15:00', '2027-03-22T09:00').restant).toBe(30);
  });

  it('72 h calendaires pour un signalement', () => {
    expect(delaiSignalement('2027-03-20T16:00', '2027-03-22T09:00')).toEqual({ echeance: '2027-03-23T16:00', restant: 31 });
  });

  it('un refus de dossier doit être motivé', () => {
    expect(motifValide('')).toBe(false);
    expect(motifValide('   ')).toBe(false);
    expect(motifValide('Pièce illisible')).toBe(true);
  });

  it('détecte les mêmes photos sur deux profils', () => {
    expect(photosEnDouble([{ compteId: 'a', photos: ['x', 'y'] }, { compteId: 'b', photos: ['y'] }, { compteId: 'c', photos: ['z'] }])).toEqual([
      { photo: 'y', profils: ['a', 'b'] },
    ]);
  });
});
