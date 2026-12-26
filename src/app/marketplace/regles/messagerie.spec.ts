import { describe, expect, it } from 'vitest';
import { Conversation, MessageConversation, Signalement } from '../modeles';
import {
  adminPeutLire, ajouterMessage, estLu, idConversation, marquerLu, nonLus, nouvelleConversation, peutEcrire,
  photosDuClient, relanceDisponible, verifierFichier, verifierMessage,
} from './messagerie';
import { verifierCommentaire } from './devis-client';

const msg = (cle: string, auteur: MessageConversation['auteur'], texte = 'Bonjour'): MessageConversation => ({ id: cle, cle, auteur, date: '2027-03-22T10:00', texte });

describe('Messagerie : règles (FP14, R16 à R21)', () => {
  it('une seule conversation par couple : identifiant déterministe', () => {
    expect(idConversation('cli-1', 'pro-a')).toBe(idConversation('cli-1', 'pro-a'));
    expect(idConversation('cli-1', 'pro-a')).not.toBe(idConversation('cli-1', 'pro-b'));
  });

  it('un message ajouté deux fois (même clé) ne figure qu\'une fois ; aucun message existant ne change', () => {
    let c = nouvelleConversation('cli-1', 'pro-a', '2027-03-22T09:00');
    c = ajouterMessage(c, msg('k1', 'client'));
    const premier = c.messages[0];
    c = ajouterMessage(c, msg('k1', 'client', 'texte modifié'));
    c = ajouterMessage(c, msg('k2', 'pro'));
    expect(c.messages).toHaveLength(2);
    expect(c.messages[0]).toBe(premier);
    expect(c.messages[0].texte).toBe('Bonjour');
  });

  it('non lus, état envoyé puis lu', () => {
    let c: Conversation = nouvelleConversation('cli-1', 'pro-a', '2027-03-22T09:00');
    c = ajouterMessage(c, msg('a', 'client'));
    c = ajouterMessage(c, { ...msg('e', 'etape'), texte: undefined, etape: { nature: 'demande_envoyee', cible: { type: 'demande', id: 'd' }, detail: 'x' } });
    c = ajouterMessage(c, msg('b', 'client'));
    expect(nonLus(c, 'pro')).toBe(2);
    expect(nonLus(c, 'client')).toBe(0);
    expect(estLu(c, 0)).toBe(false);
    c = marquerLu(c, 'pro');
    expect(nonLus(c, 'pro')).toBe(0);
    expect(estLu(c, 2)).toBe(true);
  });

  it('compte vérifié obligatoire ; la personne bloquée ne peut plus écrire, et la raison est donnée', () => {
    expect(peutEcrire(undefined, 'client', false, 'Patrick').ok).toBe(false);
    expect(peutEcrire({ bloquePar: [] }, 'client', true, 'Patrick').ok).toBe(true);
    const bloque = peutEcrire({ bloquePar: ['pro'] }, 'client', true, 'Patrick');
    expect(bloque).toEqual({ ok: false, raison: expect.stringContaining('ne souhaite plus') });
    expect(peutEcrire({ bloquePar: ['client'] }, 'client', true, 'Patrick')).toEqual({ ok: false, raison: expect.stringContaining('Débloquez') });
  });

  it('relance WhatsApp : après acceptation, ou avant si le destinataire l\'autorise ; jamais si bloqué', () => {
    const base = { demandeAcceptee: false, destinataireAutorise: false, bloque: false, nomDestinataire: 'Patrick' };
    expect(relanceDisponible(base)).toEqual({ ok: false, raison: expect.stringContaining('après l\'acceptation') });
    expect(relanceDisponible({ ...base, demandeAcceptee: true }).ok).toBe(true);
    expect(relanceDisponible({ ...base, destinataireAutorise: true }).ok).toBe(true);
    expect(relanceDisponible({ ...base, demandeAcceptee: true, bloque: true }).ok).toBe(false);
  });

  it('l\'administrateur ne lit qu\'une conversation signalée', () => {
    const sig: Signalement = { id: 's', cible: { type: 'conversation', id: 'conv-x' }, motif: 'm', auteurCompteId: 'c', date: '2027-03-22T10:00', statut: 'ouvert' };
    expect(adminPeutLire('conv-x', [sig])).toBe(true);
    expect(adminPeutLire('conv-y', [sig])).toBe(false);
    expect(adminPeutLire('conv-x', [{ ...sig, cible: { type: 'profil', id: 'conv-x' } }])).toBe(false);
  });

  it('limites : texte ou photo, 4 photos, images seulement, taille ; commentaire de modification obligatoire', () => {
    expect(verifierMessage('  ', [])).not.toBeNull();
    expect(verifierMessage('', [{ id: 'p', source: 'exemple', nom: 'fuite-eau' }])).toBeNull();
    const cinq = Array.from({ length: 5 }, (_, i) => ({ id: `p${i}`, source: 'exemple' as const, nom: 'fuite-eau' }));
    expect(verifierMessage('x', cinq)).toContain('4 photos');
    expect(verifierMessage('x', [{ id: 'p', source: 'appareil', dataUrl: 'data:', octets: 900_000 }])).toContain('trop lourde');
    expect(verifierFichier({ type: 'application/pdf', size: 10 }, 0)).not.toBeNull();
    expect(verifierFichier({ type: 'image/jpeg', size: 20_000_000 }, 0)).not.toBeNull();
    expect(verifierFichier({ type: 'image/jpeg', size: 2_000_000 }, 4)).not.toBeNull();
    expect(verifierFichier({ type: 'image/jpeg', size: 2_000_000 }, 1)).toBeNull();
    expect(verifierCommentaire(' ok ')).not.toBeNull();
    expect(verifierCommentaire('Moins cher svp')).toBeNull();
  });

  it('la demande propose les photos jointes par le client, pas celles du professionnel', () => {
    let c = nouvelleConversation('cli-1', 'pro-a', '2027-03-22T09:00');
    c = ajouterMessage(c, { ...msg('a', 'client'), photos: [{ id: 'p1', source: 'exemple', nom: 'prise-abimee' }] });
    c = ajouterMessage(c, { ...msg('b', 'pro'), photos: [{ id: 'p2', source: 'exemple', nom: 'fuite-eau' }] });
    expect(photosDuClient(c).map((p) => p.id)).toEqual(['p1']);
  });
});
