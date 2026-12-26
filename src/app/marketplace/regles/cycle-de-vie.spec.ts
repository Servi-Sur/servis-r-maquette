import { describe, expect, it } from 'vitest';
import { Acteur, Prestation, StatutPrestation } from '../modeles';
import { actionsPossibles, appliquerTransition, contactVisible, TransitionInterdite, verifierTransition } from './cycle-de-vie';

const STATUTS: StatutPrestation[] = ['envoyee', 'acceptee', 'refusee', 'annulee', 'realisee', 'confirmee'];
const ACTEURS: Acteur[] = ['client', 'pro'];
const AVANT = '2027-03-20T10:00';
const PREVUE = '2027-03-21T10:00';
const APRES = '2027-03-22T10:00';

function presta(statut: StatutPrestation): Prestation {
  return {
    id: 'p1', clientCompteId: 'c', proCompteId: 'p', metier: 'electricien', besoin: 'x', datePrevue: PREVUE,
    commune: 'Lemba', quartier: 'q', repere: '', statut, historique: [], creeLe: '2027-03-01T10:00',
  };
}

/** Les seules transitions permises, avec l'acteur et la condition de date. */
const PERMISES = new Set([
  'envoyee>acceptee:pro',
  'envoyee>refusee:pro',
  'envoyee>annulee:client',
  'acceptee>annulee:pro',
  'acceptee>annulee:client',
  'acceptee>realisee:pro',
  'realisee>confirmee:client',
  'acceptee>confirmee:client', // seulement après la date prévue
]);

describe('Cycle de vie d\'une prestation', () => {
  it('refuse toute transition hors du schéma, pour chaque état, cible et acteur (après la date prévue)', () => {
    for (const de of STATUTS) {
      for (const vers of STATUTS) {
        for (const acteur of ACTEURS) {
          const attendu = PERMISES.has(`${de}>${vers}:${acteur}`);
          expect(verifierTransition(presta(de), vers, acteur, APRES).ok, `${de} -> ${vers} par ${acteur}`).toBe(attendu);
        }
      }
    }
  });

  it('le client ne confirme une prestation acceptée qu\'une fois la date prévue passée (R3)', () => {
    expect(verifierTransition(presta('acceptee'), 'confirmee', 'client', AVANT).ok).toBe(false);
    expect(verifierTransition(presta('acceptee'), 'confirmee', 'client', PREVUE).ok).toBe(true);
    expect(verifierTransition(presta('acceptee'), 'confirmee', 'client', APRES).ok).toBe(true);
  });

  it('le professionnel ne peut jamais confirmer lui-même', () => {
    for (const de of STATUTS) expect(verifierTransition(presta(de), 'confirmee', 'pro', APRES).ok).toBe(false);
  });

  it('les états finaux ne bougent plus', () => {
    for (const de of ['refusee', 'annulee', 'confirmee'] as const) {
      expect(actionsPossibles(presta(de), 'client', APRES)).toEqual([]);
      expect(actionsPossibles(presta(de), 'pro', APRES)).toEqual([]);
    }
  });

  it('appliquerTransition lève une erreur sur une transition interdite, même appelée par le code', () => {
    expect(() => appliquerTransition(presta('envoyee'), 'realisee', 'pro', APRES)).toThrow(TransitionInterdite);
    expect(() => appliquerTransition(presta('refusee'), 'acceptee', 'pro', APRES)).toThrow(TransitionInterdite);
    expect(() => appliquerTransition(presta('envoyee'), 'acceptee', 'client', APRES)).toThrow(TransitionInterdite);
  });

  it('appliquerTransition historise la transition sans modifier l\'original', () => {
    const p = presta('envoyee');
    const q = appliquerTransition(p, 'acceptee', 'pro', AVANT);
    expect(q.statut).toBe('acceptee');
    expect(q.historique).toEqual([{ statut: 'acceptee', date: AVANT, par: 'pro' }]);
    expect(p.statut).toBe('envoyee');
  });

  it('le numéro reste masqué tant que la demande n\'est pas acceptée (R2)', () => {
    expect(contactVisible(presta('envoyee'))).toBe(false);
    expect(contactVisible(presta('refusee'))).toBe(false);
    expect(contactVisible(presta('acceptee'))).toBe(true);
    expect(contactVisible(presta('confirmee'))).toBe(true);
  });
});
