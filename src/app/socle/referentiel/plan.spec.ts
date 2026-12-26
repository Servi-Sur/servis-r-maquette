import { describe, expect, it } from 'vitest';
import { COMMUNES } from './communes';
import { PLAN_COMMUNES, positionSimulee } from './plan';

describe('Plan schématique et position simulée (FA6)', () => {
  it('chaque commune a une place sur le plan', () => {
    for (const c of COMMUNES) expect(PLAN_COMMUNES[c]).toBeDefined();
    expect(Object.keys(PLAN_COMMUNES)).toHaveLength(24);
  });
  it('la position simulée reste près du centre de la commune et est reproductible', () => {
    const a = positionSimulee('Lemba', 'x');
    expect(a).toEqual(positionSimulee('Lemba', 'x'));
    expect(Math.abs(a.lat - PLAN_COMMUNES.Lemba.lat)).toBeLessThan(0.005);
    expect(Math.abs(a.lon - PLAN_COMMUNES.Lemba.lon)).toBeLessThan(0.005);
    expect(a.simulee).toBe(true);
  });
});
