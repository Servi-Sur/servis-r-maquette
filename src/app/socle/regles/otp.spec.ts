import { describe, expect, it } from 'vitest';
import { ajouterMinutes } from '../temps';
import { creerOtp, OTP_ESSAIS_MAX, verifierOtp } from './otp';

describe('Code à usage unique (R1, FA7, FA10)', () => {
  const t0 = '2027-03-22T09:00';
  const otp = creerOtp(42, t0);

  it('accepte le bon code, même saisi avec des espaces', () => {
    expect(verifierOtp(otp, otp.code, t0)).toEqual({ ok: true });
    expect(verifierOtp(otp, `${otp.code.slice(0, 3)} ${otp.code.slice(3)}`, t0)).toEqual({ ok: true });
  });
  it('refuse un code faux et compte les essais restants', () => {
    expect(verifierOtp(otp, '000000', t0)).toEqual({ ok: false, raison: 'faux', restants: OTP_ESSAIS_MAX - 1 });
  });
  it('refuse un code expiré après 10 minutes', () => {
    expect(verifierOtp(otp, otp.code, ajouterMinutes(t0, 11))).toEqual({ ok: false, raison: 'expire' });
    expect(verifierOtp(otp, otp.code, otp.expireLe).ok).toBe(true);
  });
  it('bloque après le nombre maximal d\'essais, même avec le bon code', () => {
    expect(verifierOtp({ ...otp, essais: OTP_ESSAIS_MAX }, otp.code, t0)).toEqual({ ok: false, raison: 'bloque' });
  });
  it('sans code en cours, rien ne passe', () => {
    expect(verifierOtp(undefined, '123456', t0)).toEqual({ ok: false, raison: 'absent' });
  });
  it('un renvoi produit un nouveau code', () => {
    expect(creerOtp(43, t0).code).not.toBe(otp.code);
  });
});
