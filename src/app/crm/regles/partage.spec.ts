import { describe, expect, it } from 'vitest';
import { ajouterJours } from '../../socle/temps';
import { apercuLien, creerJeton, lienReutilisable, lienValide, messagePrerempli, nouveauLien } from './partage';

describe('Partage WhatsApp (R15, FP8)', () => {
  const t0 = '2027-03-22T09:00';
  const lien = nouveauLien('facture', 'fact-x', 'pro-a', t0, 'g');

  it('le lien est temporaire : valide 7 jours, expiré ensuite', () => {
    expect(lienValide(lien, ajouterJours(t0, 7))).toBe(true);
    expect(lienValide(lien, ajouterJours(t0, 8))).toBe(false);
  });
  it('le jeton ne révèle pas le document et change d\'un lien à l\'autre', () => {
    expect(lien.jeton).not.toContain('fact');
    expect(lien.jeton).toHaveLength(12);
    expect(creerJeton('a')).not.toBe(creerJeton('b'));
  });
  it('un lien encore valide est réutilisé, un lien expiré ne l\'est pas', () => {
    expect(lienReutilisable([lien], 'facture', 'fact-x', ajouterJours(t0, 1))).toBe(lien);
    expect(lienReutilisable([lien], 'facture', 'fact-x', ajouterJours(t0, 9))).toBeUndefined();
    expect(lienReutilisable([lien], 'devis', 'fact-x', t0)).toBeUndefined();
  });
  it('le message prérempli contient nom, numéro, montant, devise et lien', () => {
    const m = messagePrerempli({ type: 'devis', numero: 'D-2027-0004', total: 54000, devise: 'CDF', clientNom: 'Mireille Kabongo', proNom: 'Patrick Mbuyi', url: 'https://x/#/document/abc' });
    for (const attendu of ['Mireille Kabongo', 'D-2027-0004', '54', 'https://x/#/document/abc', 'Patrick Mbuyi']) expect(m).toContain(attendu);
  });
  it('l\'aperçu du lien ne montre ni le montant ni le nom du client', () => {
    const a = apercuLien('devis', 'Patrick Mbuyi', 'servi-sur.github.io');
    const texte = Object.values(a).join(' ');
    expect(a.titre).toBe('Devis');
    expect(texte).toContain('Patrick Mbuyi');
    expect(texte).not.toMatch(/\d{2,}|FC|USD|CDF|Mireille/);
  });
});
