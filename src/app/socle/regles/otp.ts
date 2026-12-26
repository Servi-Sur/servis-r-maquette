import { ajouterMinutes, Horodatage } from '../temps';

/** Code à usage unique envoyé par SMS (R1, FA7). En développement, MessagePit capte le SMS. */
export interface CodeOtp {
  code: string;
  envoyeLe: Horodatage;
  expireLe: Horodatage;
  essais: number;
}

export const OTP_DUREE_MINUTES = 10;
/** FA10 : tentatives limitées. Au-delà, il faut demander un nouveau code. */
export const OTP_ESSAIS_MAX = 5;

export type VerdictOtp =
  | { ok: true }
  | { ok: false; raison: 'absent' | 'expire' | 'bloque' }
  | { ok: false; raison: 'faux'; restants: number };

/** Code à 6 chiffres, dérivé d'une graine : la démo reste reproductible. */
export function genererCode(graine: number): string {
  let x = (graine * 2654435761) % 4294967296;
  x = ((x ^ (x >>> 13)) * 1274126177) % 4294967296;
  return String(100000 + (Math.abs(x) % 900000));
}

export function creerOtp(graine: number, maintenant: Horodatage): CodeOtp {
  return { code: genererCode(graine), envoyeLe: maintenant, expireLe: ajouterMinutes(maintenant, OTP_DUREE_MINUTES), essais: 0 };
}

/** Vérifie une saisie. L'appelant enregistre l'essai consommé (otp.essais + 1) si le code est faux. */
export function verifierOtp(otp: CodeOtp | undefined, saisie: string, maintenant: Horodatage): VerdictOtp {
  if (!otp) return { ok: false, raison: 'absent' };
  if (otp.essais >= OTP_ESSAIS_MAX) return { ok: false, raison: 'bloque' };
  if (maintenant > otp.expireLe) return { ok: false, raison: 'expire' };
  if (saisie.replace(/\s/g, '') !== otp.code) return { ok: false, raison: 'faux', restants: OTP_ESSAIS_MAX - otp.essais - 1 };
  return { ok: true };
}

export function messageOtp(v: VerdictOtp): string {
  if (v.ok) return 'Numéro vérifié.';
  switch (v.raison) {
    case 'absent': return 'Aucun code en cours. Demandez un code.';
    case 'expire': return `Ce code a expiré (il est valable ${OTP_DUREE_MINUTES} minutes). Demandez un nouveau code.`;
    case 'bloque': return 'Trop d\'essais. Demandez un nouveau code.';
    case 'faux': return v.restants > 0
      ? `Code incorrect. Il vous reste ${v.restants} essai${v.restants > 1 ? 's' : ''}.`
      : 'Code incorrect. Demandez un nouveau code.';
  }
}
