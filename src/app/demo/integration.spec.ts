import { ApplicationInitStatus } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { Crm } from '../crm/services/crm.service';
import { provideServisur } from '../demarrage';
import { AvisService } from '../marketplace/services/avis.service';
import { DocumentsClient } from '../marketplace/services/documents-client.service';
import { Prestations, SaisieDemande } from '../marketplace/services/prestations.service';
import { Profils } from '../marketplace/services/profils.service';
import { Comptes } from '../socle/comptes.service';
import { Horloge } from '../socle/horloge.service';
import { Reseau } from '../socle/reseau.service';
import { CLE_STOCKAGE, Store, VERSION_ETAT } from '../socle/store';
import { EtatSocleService } from '../socle/etat-socle';
import { ID_CLIENT_DEMO, ID_PRO_A, ID_PRO_B } from './donnees/personnes';

async function demarrer() {
  TestBed.configureTestingModule({ providers: [provideServisur()] });
  await TestBed.inject(ApplicationInitStatus).donePromise;
  return {
    comptes: TestBed.inject(Comptes),
    prestations: TestBed.inject(Prestations),
    crm: TestBed.inject(Crm),
    profils: TestBed.inject(Profils),
    avis: TestBed.inject(AvisService),
    docs: TestBed.inject(DocumentsClient),
    horloge: TestBed.inject(Horloge),
    reseau: TestBed.inject(Reseau),
    store: TestBed.inject(Store),
    socle: TestBed.inject(EtatSocleService),
  };
}

const saisie = (date: string): SaisieDemande => ({
  proCompteId: ID_PRO_A, metier: 'electricien', besoin: 'Prises de la chambre sans courant', datePrevue: date,
  commune: 'Lemba', quartier: 'Salongo', repere: "Près de l'église",
});

describe('Parcours complet à travers le bus d\'événements', () => {
  beforeEach(() => localStorage.clear());

  it('demande -> acceptation -> fiche et rendez-vous -> devis -> facture -> encaissement -> réalisée -> confirmée -> avis', async () => {
    const s = await demarrer();
    const date = '2027-03-24T10:00';
    s.comptes.connecter(ID_CLIENT_DEMO);
    const env = s.prestations.envoyerDemande(ID_CLIENT_DEMO, saisie(date), 'cle-1');
    expect(env).toEqual({ ok: true, reseau: 'envoye' });
    const demande = s.prestations.duClient(ID_CLIENT_DEMO).find((p) => p.cleEnvoi === 'cle-1')!;
    expect(demande.statut).toBe('envoyee');

    s.comptes.connecter(ID_PRO_A);
    const nbFiches = s.crm.fiches().length;
    expect(s.prestations.changerStatut(demande.id, 'acceptee', 'pro', ID_PRO_A).ok).toBe(true);
    // Deuxième acceptation (double clic, réseau instable) : refusée, et aucun doublon.
    expect(s.prestations.changerStatut(demande.id, 'acceptee', 'pro', ID_PRO_A).ok).toBe(false);
    expect(s.crm.fiches().length).toBe(nbFiches + 1);
    const fiche = s.crm.ficheDeDemande(demande.id)!;
    expect(fiche).toMatchObject({ nom: 'Mireille Kabongo', origine: 'marketplace' });
    expect(s.crm.rendezVous().filter((r) => r.demandeId === demande.id)).toHaveLength(1);
    expect(s.socle.etat().journal.some((j) => j.type === 'DemandeAcceptee')).toBe(true);

    const dv = s.crm.enregistrerDevis({ ficheId: fiche.id, objet: 'Réparation', devise: 'USD', lignes: [{ libelle: 'Main-d\'œuvre', quantite: 1, prixUnitaire: 50 }] }, true, 'dv-1');
    expect(dv.ok).toBe(true);
    const devis = s.crm.devisParCle('dv-1')!;
    expect(devis.statut).toBe('envoye');
    expect(devis.numero).toBe('D-2027-0012');

    s.comptes.connecter(ID_CLIENT_DEMO);
    expect(s.docs.duClient(ID_CLIENT_DEMO).some((d) => d.id === devis.id)).toBe(true);
    expect(s.docs.repondreDevis(devis.id, ID_CLIENT_DEMO, true)).toBeNull();

    s.comptes.connecter(ID_PRO_A);
    expect(s.crm.unDevis(devis.id)).toMatchObject({ statut: 'ok', valeur: { statut: 'accepte' } });
    const fact = s.crm.facturerDevis(devis.id);
    expect(fact.ok).toBe(true);
    if (!fact.ok) return;
    expect(fact.facture.numero).toBe('F-2027-0007');
    expect(s.crm.facturerDevis(devis.id).ok).toBe(false);
    expect(s.crm.declarerEncaissement(fact.facture.id)).toBeNull();
    expect(s.crm.declarerEncaissement(fact.facture.id)).not.toBeNull();

    // Sans confirmation : pas d'avis.
    expect(s.avis.publier(demande.id, ID_CLIENT_DEMO, 5, '').ok).toBe(false);

    s.horloge.allerA('2027-03-24T12:00');
    const rdv = s.crm.rdvDeDemande(demande.id)!;
    expect(s.crm.terminerRdv(rdv.id)).toBeNull();
    expect(s.prestations.parId(demande.id)!.statut).toBe('realisee');

    const avant = s.profils.vue(ID_PRO_A)!.reputation;
    expect(s.prestations.changerStatut(demande.id, 'confirmee', 'client', ID_CLIENT_DEMO).ok).toBe(true);
    expect(s.avis.publier(demande.id, ID_CLIENT_DEMO, 3, 'Correct').ok).toBe(true);
    expect(s.avis.publier(demande.id, ID_CLIENT_DEMO, 5, 'Encore').ok).toBe(false);
    const apres = s.profils.vue(ID_PRO_A)!.reputation;
    expect(apres.nbAvis).toBe(avant.nbAvis + 1);
    expect(apres.nbConfirmees).toBe(avant.nbConfirmees + 1);
    expect(apres.note).not.toBe(avant.note);
  });

  it('le professionnel B n\'accède pas à la fiche, au devis ni à la facture de A', async () => {
    const s = await demarrer();
    s.comptes.connecter(ID_PRO_A);
    const ficheA = s.crm.fiches()[0];
    const devisA = s.crm.devis()[0];
    const factureA = s.crm.factures()[0];
    s.comptes.connecter(ID_PRO_B);
    expect(s.crm.fiche(ficheA.id).statut).toBe('refuse');
    expect(s.crm.unDevis(devisA.id).statut).toBe('refuse');
    expect(s.crm.uneFacture(factureA.id).statut).toBe('refuse');
    expect(s.crm.fiches().every((f) => f.proCompteId === ID_PRO_B)).toBe(true);
    expect(s.crm.supprimerFiche(ficheA.id)).not.toBeNull();
    expect(s.crm.declarerEncaissement(factureA.id)).not.toBeNull();
  });

  it('le client en commun a deux fiches indépendantes chez A et chez B', async () => {
    const s = await demarrer();
    const fiches = s.crm.etat().fiches.filter((f) => f.clientCompteId === 'cli-2' && [ID_PRO_A, ID_PRO_B].includes(f.proCompteId));
    expect(fiches.map((f) => f.proCompteId).sort()).toEqual([ID_PRO_A, ID_PRO_B]);
    expect(fiches[0].id).not.toBe(fiches[1].id);
  });

  it('réseau coupé : la demande est mise en attente une seule fois et part une seule fois au retour', async () => {
    const s = await demarrer();
    s.comptes.connecter(ID_CLIENT_DEMO);
    s.reseau.couper();
    const nb = s.prestations.toutes().length;
    expect(s.prestations.envoyerDemande(ID_CLIENT_DEMO, saisie('2027-03-25T10:00'), 'cle-off')).toEqual({ ok: true, reseau: 'en_attente' });
    expect(s.prestations.envoyerDemande(ID_CLIENT_DEMO, saisie('2027-03-25T10:00'), 'cle-off')).toEqual({ ok: true, reseau: 'deja_en_attente' });
    expect(s.prestations.toutes().length).toBe(nb);
    expect(s.reseau.fileAttente()).toHaveLength(1);
    expect(s.reseau.retablir()).toBe(1);
    expect(s.prestations.toutes().length).toBe(nb + 1);
    expect(s.reseau.retablir()).toBe(0);
    expect(s.prestations.envoyerDemande(ID_CLIENT_DEMO, saisie('2027-03-25T10:00'), 'cle-off')).toEqual({ ok: true, reseau: 'envoye' });
    expect(s.prestations.toutes().length).toBe(nb + 1);
  });

  it('réseau coupé : une acceptation cliquée deux fois ne crée qu\'une fiche et qu\'un rendez-vous', async () => {
    const s = await demarrer();
    s.comptes.connecter(ID_PRO_A);
    const nbRdv = s.crm.rendezVous().length;
    s.reseau.couper();
    expect(s.prestations.changerStatut('dem-a9', 'acceptee', 'pro', ID_PRO_A)).toEqual({ ok: true, reseau: 'en_attente' });
    expect(s.prestations.changerStatut('dem-a9', 'acceptee', 'pro', ID_PRO_A)).toEqual({ ok: true, reseau: 'deja_en_attente' });
    s.reseau.retablir();
    expect(s.crm.rendezVous().length).toBe(nbRdv + 1);
    expect(s.crm.rendezVous().filter((r) => r.demandeId === 'dem-a9')).toHaveLength(1);
  });

  it('une transition interdite est refusée par le service', async () => {
    const s = await demarrer();
    // Le client ne peut pas accepter, le pro ne peut pas confirmer, une demande refusée ne revient pas.
    expect(s.prestations.changerStatut('dem-a9', 'acceptee', 'client', 'cli-4').ok).toBe(false);
    expect(s.prestations.changerStatut('dem-a12', 'confirmee', 'pro', ID_PRO_A).ok).toBe(false);
    expect(s.prestations.changerStatut('dem-a10', 'acceptee', 'pro', ID_PRO_A).ok).toBe(false);
    // B ne peut pas agir sur une demande adressée à A.
    expect(s.prestations.changerStatut('dem-a9', 'acceptee', 'pro', ID_PRO_B).ok).toBe(false);
    // Acceptée avant la date prévue : pas de confirmation directe (R3).
    expect(s.prestations.changerStatut('dem-a8', 'confirmee', 'client', 'cli-6').ok).toBe(false);
    // Acceptée et date passée : confirmation directe permise (R3).
    expect(s.prestations.changerStatut('dem-m3', 'confirmee', 'client', ID_CLIENT_DEMO).ok).toBe(true);
  });

  it('rappel la veille déclenché par l\'horloge simulée', async () => {
    const s = await demarrer();
    s.comptes.connecter(ID_PRO_A);
    // Au démarrage (22 mars), le rendez-vous du 23 a déjà reçu son rappel.
    expect(s.crm.rendezVous().find((r) => r.demandeId === 'dem-a8')!.rappelEnvoye).toBe(true);
    const r24 = s.crm.rendezVous().find((r) => r.id === 'rdv-h5')!;
    expect(r24.rappelEnvoye).toBe(false);
    s.horloge.avancerJours(1);
    expect(s.crm.rendezVous().find((r) => r.id === 'rdv-h5')!.rappelEnvoye).toBe(true);
    expect(s.socle.etat().boiteEnvoi.some((m) => m.objet === 'Rappel de rendez-vous')).toBe(true);
  });
});

describe('Inscription et activation (R1, FA7)', () => {
  beforeEach(() => localStorage.clear());

  it('un numéro = un compte ; vérification par code SMS : faux, expiré, renvoi, échec d\'envoi', async () => {
    const s = await demarrer();
    const doublon = s.comptes.inscrire({ role: 'client', nom: 'Test', telephone: '+243000000001', commune: 'Lemba', consentement: true });
    expect(doublon.ok).toBe(false);
    expect(s.socle.etat().tentativesDoublon.length).toBe(2);
    const sansConsentement = s.comptes.inscrire({ role: 'pro', nom: 'Test', telephone: '+243000000555', commune: 'Lemba', consentement: false });
    expect(sansConsentement.ok).toBe(false);

    const r = s.comptes.inscrire({ role: 'pro', nom: 'Jean Test', telephone: '+243 000 000 555', commune: 'Lemba', consentement: true });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const id = r.compte.id;
    expect(s.comptes.parId(id)).toMatchObject({ statut: 'a_activer', telephoneConfirme: false });

    // Échec d'envoi (FA5) : réseau coupé, rien n'est envoyé ni mis en file.
    s.reseau.couper();
    expect(s.comptes.envoyerCode(id)).toBe('echec');
    expect(s.socle.etat().fileAttente.length).toBe(0);
    s.reseau.retablir();

    expect(s.comptes.envoyerCode(id)).toBe('envoye');
    const sms = s.socle.etat().boiteEnvoi[0];
    expect(sms.canal).toBe('sms');
    const premier = s.comptes.parId(id)!.otp!.code;
    expect(sms.corps).toContain(premier);

    expect(s.comptes.verifierCode(id, '000000')).toMatchObject({ ok: false, raison: 'faux' });
    expect(s.comptes.parId(id)!.otp!.essais).toBe(1);

    // Code expiré, puis renvoi : l'ancien code ne marche plus.
    s.horloge.avancerJours(1);
    expect(s.comptes.verifierCode(id, premier)).toMatchObject({ ok: false, raison: 'expire' });
    expect(s.comptes.envoyerCode(id)).toBe('envoye');
    const second = s.comptes.parId(id)!.otp!.code;
    expect(second).not.toBe(premier);
    expect(s.comptes.verifierCode(id, second)).toEqual({ ok: true });
    expect(s.comptes.parId(id)).toMatchObject({ statut: 'actif', telephoneConfirme: true });
    expect(s.comptes.parId(id)!.otp).toBeUndefined();
    expect(s.profils.vue(id)).toBeDefined();
    expect(s.comptes.exporter(id)['compte']).not.toHaveProperty('otp');
  });
});

describe('Store et jeu de démo', () => {
  beforeEach(() => localStorage.clear());

  it('repart du jeu de démo si les données sont illisibles ou d\'une autre version', async () => {
    localStorage.setItem(CLE_STOCKAGE, '{pas du json');
    let s = await demarrer();
    expect(s.store.repartiDuJeuDeDemo).toBe(true);
    TestBed.resetTestingModule();
    localStorage.setItem(CLE_STOCKAGE, JSON.stringify({ version: VERSION_ETAT + 1, donnees: {} }));
    s = await demarrer();
    expect(s.store.repartiDuJeuDeDemo).toBe(true);
    expect(s.comptes.tous().length).toBe(29);
  });

  it('garde l\'état sauvegardé de la même version', async () => {
    let s = await demarrer();
    s.comptes.connecter(ID_PRO_B);
    TestBed.resetTestingModule();
    s = await demarrer();
    expect(s.store.repartiDuJeuDeDemo).toBe(false);
    expect(s.comptes.courant()!.id).toBe(ID_PRO_B);
  });

  it('contient les situations demandées, avec des compteurs calculés', async () => {
    const s = await demarrer();
    const vues = s.profils.vues();
    expect(vues.length).toBe(20);
    expect(s.comptes.tous().filter((c) => c.role === 'client').length).toBe(8);
    expect(vues.some((v) => v.verifie)).toBe(true);
    expect(vues.some((v) => !v.verifie && v.visible)).toBe(true);
    expect(vues.some((v) => v.profil.dossier.statut === 'en_attente')).toBe(true);
    expect(vues.some((v) => v.profil.dossier.statut === 'refuse')).toBe(true);
    expect(vues.some((v) => v.visible && v.reputation.nbAvis === 0)).toBe(true);
    expect(vues.some((v) => v.compte.statut === 'suspendu')).toBe(true);
    expect(vues.some((v) => (v.reputation.note ?? 0) >= 4.8)).toBe(true);
    expect(vues.some((v) => v.reputation.note !== null && v.reputation.note < 3.5)).toBe(true);
    expect(s.prestations.toutes().some((p) => p.statut === 'envoyee' && p.proCompteId === ID_PRO_A)).toBe(true);
    expect(s.prestations.duClient(ID_CLIENT_DEMO).some((p) => p.statut === 'realisee')).toBe(true);

    s.comptes.connecter(ID_PRO_A);
    expect(s.crm.fiches().length).toBe(15);
    expect(s.crm.fiches().filter((f) => f.origine === 'manuel').length).toBe(9);
    expect(new Set(s.crm.devis().map((d) => d.statut))).toEqual(new Set(['brouillon', 'envoye', 'accepte', 'refuse', 'modification_demandee']));
    expect(new Set(s.crm.factures().map((f) => f.devise))).toEqual(new Set(['CDF', 'USD']));
    const a = s.profils.vue(ID_PRO_A)!.reputation;
    expect(a).toEqual({ note: 4.7, nbAvis: 6, nbConfirmees: 7 });
  });
});

describe('Partage WhatsApp par lien temporaire (R15)', () => {
  beforeEach(() => localStorage.clear());

  it('lien créé une fois, message envoyé, lecture sans compte, expiration, refus pour un autre professionnel', async () => {
    const s = await demarrer();
    s.comptes.connecter(ID_PRO_B);
    expect(s.crm.preparerPartage('devis', 'devis-a01', 'https://x/', 'x')).toMatchObject({ ok: false });

    s.comptes.connecter(ID_PRO_A);
    const p = s.crm.preparerPartage('devis', 'devis-a01', 'https://x/', 'x');
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.url).toBe(`https://x/#/document/${p.lien.jeton}`);
    expect(p.message).toContain('D-2026-0001');
    expect(Object.values(p.apercu).join(' ')).not.toMatch(/USD|216|Tantine/);
    const encore = s.crm.preparerPartage('devis', 'devis-a01', 'https://x/', 'x');
    expect(encore.ok && encore.lien.jeton).toBe(p.lien.jeton);

    expect(s.crm.envoyerPartage('devis', 'devis-a01', p.message)).toBeNull();
    expect(s.socle.etat().boiteEnvoi[0]).toMatchObject({ canal: 'whatsapp', corps: p.message });

    s.comptes.connecter(null);
    expect(s.crm.lirePartage(p.lien.jeton).statut).toBe('valide');
    expect(s.crm.lirePartage('inconnu').statut).toBe('inconnu');
    expect(s.crm.lirePartage('exp1r3d3m0aa').statut).toBe('expire');
    s.horloge.avancerJours(8);
    expect(s.crm.lirePartage(p.lien.jeton).statut).toBe('expire');
  });
});

describe('Messagerie et parcours du premier message au devis (FP14, R16 à R21)', () => {
  beforeEach(() => localStorage.clear());

  async function avecMessagerie() {
    const s = await demarrer();
    const { Messagerie } = await import('../marketplace/services/messagerie.service');
    const { Moderation } = await import('../marketplace/services/moderation.service');
    return { ...s, messagerie: TestBed.inject(Messagerie), moderation: TestBed.inject(Moderation) };
  }

  it('message avec photo, demande qui reprend la photo, acceptation, devis modifié, version 2 acceptée, avis', async () => {
    const s = await avecMessagerie();
    const conv = 'conv-cli-1-pro-a';
    expect(s.messagerie.parId(conv)).toBeUndefined();
    const photo = { id: 'ph-t1', source: 'exemple' as const, nom: 'prise-abimee' };
    expect(s.messagerie.envoyer(ID_CLIENT_DEMO, ID_PRO_A, 'client', 'Ma prise a noirci, voici une photo.', [photo], 'k1')).toEqual({ ok: true, reseau: 'envoye' });
    expect(s.messagerie.totalNonLus(ID_PRO_A)).toBeGreaterThanOrEqual(1);
    s.messagerie.envoyer(ID_CLIENT_DEMO, ID_PRO_A, 'pro', 'Je peux venir mercredi à 10 h, environ 40 000 FC.', [], 'k2');
    expect(s.messagerie.duCompte(ID_CLIENT_DEMO).filter((x) => x.conversation.id === conv)).toHaveLength(1);

    // Demande envoyée depuis la conversation, avec la photo et la date convenue.
    s.comptes.connecter(ID_CLIENT_DEMO);
    expect(s.prestations.envoyerDemande(ID_CLIENT_DEMO, { ...saisie('2027-03-24T10:00'), photos: [photo] }, 'cle-conv').ok).toBe(true);
    const demande = s.prestations.toutes().find((p) => p.cleEnvoi === 'cle-conv')!;
    expect(demande.photos).toEqual([photo]);
    s.comptes.connecter(ID_PRO_A);
    s.prestations.changerStatut(demande.id, 'acceptee', 'pro', ID_PRO_A);
    expect(s.crm.ficheDeDemande(demande.id)).toBeTruthy();
    expect(s.crm.rdvDeDemande(demande.id)?.date).toBe('2027-03-24T10:00');

    // Devis, demande de modification avec commentaire obligatoire.
    const fiche = s.crm.ficheDeDemande(demande.id)!;
    s.crm.enregistrerDevis({ ficheId: fiche.id, objet: 'Prises', devise: 'CDF', lignes: [{ libelle: 'Prise', quantite: 3, prixUnitaire: 8000 }] }, true, 'dv-t');
    const v1 = s.crm.devisParCle('dv-t')!;
    expect(s.docs.demanderModification(v1.id, ID_CLIENT_DEMO, '  ')).not.toBeNull();
    expect(s.docs.demanderModification(v1.id, ID_CLIENT_DEMO, 'Des prises encastrées, svp.')).toBeNull();
    expect(s.crm.unDevis(v1.id)).toMatchObject({ statut: 'ok', valeur: { statut: 'modification_demandee', modification: { commentaire: 'Des prises encastrées, svp.' } } });
    expect(s.socle.etat().journal.some((j) => j.type === 'ModificationDemandee')).toBe(true);

    // Version 2 ; l'ancienne reste consultable et ne peut plus être acceptée.
    const v2 = s.crm.creerNouvelleVersion(v1.id);
    expect(v2.ok).toBe(true);
    if (!v2.ok) return;
    expect(v2.devis).toMatchObject({ numero: v1.numero, version: 2 });
    expect(s.crm.envoyerDevis(v2.devis.id)).toBeNull();
    expect(s.docs.repondreDevis(v1.id, ID_CLIENT_DEMO, true)).not.toBeNull();
    expect(s.crm.repondreDevis(v1.id, true, 'client')).not.toBeNull();
    expect(s.docs.repondreDevis(v2.devis.id, ID_CLIENT_DEMO, true)).toBeNull();
    expect(s.crm.unDevis(v2.devis.id)).toMatchObject({ valeur: { statut: 'accepte' } });
    expect(s.crm.unDevis(v1.id)).toMatchObject({ valeur: { statut: 'modification_demandee', remplacePar: v2.devis.id } });

    s.horloge.allerA('2027-03-24T12:00');
    s.prestations.changerStatut(demande.id, 'realisee', 'pro', ID_PRO_A);
    s.prestations.changerStatut(demande.id, 'confirmee', 'client', ID_CLIENT_DEMO);
    expect(s.avis.publier(demande.id, ID_CLIENT_DEMO, 5, 'Très bien').ok).toBe(true);

    const natures = s.messagerie.parId(conv)!.messages.filter((m) => m.etape).map((m) => m.etape!.nature);
    expect(natures).toEqual(['demande_envoyee', 'demande_acceptee', 'devis_envoye', 'modification_demandee', 'devis_envoye', 'devis_accepte', 'prestation_confirmee']);
  });

  it('une demande envoyée sans discussion crée la conversation avec l\'étape « demande envoyée » (R17)', async () => {
    const s = await avecMessagerie();
    s.comptes.connecter('cli-3');
    expect(s.messagerie.duCouple('cli-3', ID_PRO_B)).toBeUndefined();
    s.prestations.envoyerDemande('cli-3', { ...saisie('2027-03-25T10:00'), proCompteId: ID_PRO_B, metier: 'plombier' }, 'direct');
    const c = s.messagerie.duCouple('cli-3', ID_PRO_B)!;
    expect(c.messages.map((m) => m.etape?.nature)).toEqual(['demande_envoyee']);
  });

  it('réseau coupé : un message écrit deux fois part une seule fois au retour du réseau', async () => {
    const s = await avecMessagerie();
    s.reseau.couper();
    const avant = s.messagerie.duCouple(ID_CLIENT_DEMO, ID_PRO_B)!.messages.length;
    expect(s.messagerie.envoyer(ID_CLIENT_DEMO, ID_PRO_B, 'client', 'Mercredi 9 h, c\'est parfait.', [], 'hors')).toEqual({ ok: true, reseau: 'en_attente' });
    expect(s.messagerie.envoyer(ID_CLIENT_DEMO, ID_PRO_B, 'client', 'Mercredi 9 h, c\'est parfait.', [], 'hors')).toEqual({ ok: true, reseau: 'deja_en_attente' });
    expect(s.messagerie.enAttente(ID_CLIENT_DEMO, ID_PRO_B)).toHaveLength(1);
    s.reseau.retablir();
    s.reseau.retablir();
    expect(s.messagerie.duCouple(ID_CLIENT_DEMO, ID_PRO_B)!.messages.length).toBe(avant + 1);
    expect(s.messagerie.enAttente(ID_CLIENT_DEMO, ID_PRO_B)).toHaveLength(0);
  });

  it('pro B étranger à la conversation de A ; administrateur seulement si signalée', async () => {
    const s = await avecMessagerie();
    const convA = s.messagerie.duCouple('cli-4', ID_PRO_A)!;
    expect(s.messagerie.coteDe(convA, ID_PRO_B)).toBeNull();
    expect(s.messagerie.preparerRelance(convA.id, ID_PRO_B, '').ok).toBe(false);
    expect(s.messagerie.pourAdmin(convA.id)).toBeUndefined();
    expect(s.messagerie.pourAdmin('conv-cli-7-pro-19')).toBeTruthy();
    // Signalement de la conversation : elle devient lisible, l'interlocuteur est le compte visé.
    s.moderation.signaler({ type: 'conversation', id: convA.id }, 'Propos insultants', ID_PRO_A);
    expect(s.messagerie.pourAdmin(convA.id)).toBeTruthy();
    const sig = s.moderation.signalements().find((x) => x.cible.id === convA.id)!;
    expect(s.moderation.compteVise(sig)).toBe('cli-4');
  });

  it('R2, R21 : sans acceptation ni autorisation, pas de relance ni de numéro ; avec l\'autorisation, relance possible', async () => {
    const s = await avecMessagerie();
    // Hervé n'a pas autorisé la relance et sa demande à Patrick n'est pas encore acceptée.
    const conv = s.messagerie.duCouple('cli-4', ID_PRO_A)!;
    const refus = s.messagerie.preparerRelance(conv.id, ID_PRO_A, 'https://x/');
    expect(refus).toEqual({ ok: false, raison: expect.stringContaining('après l\'acceptation') });
    expect(JSON.stringify(refus)).not.toContain('+243');
    // Grâce Nsimba l'a autorisée : Mireille peut la relancer avant toute demande.
    const c1 = s.messagerie.duCouple(ID_CLIENT_DEMO, ID_PRO_B)!;
    const r = s.messagerie.preparerRelance(c1.id, ID_CLIENT_DEMO, 'https://x/');
    expect(r).toMatchObject({ ok: true, url: `https://x/#/conversation/${c1.id}` });
    if (!r.ok) return;
    expect(r.message).toContain('Pouvez-vous vous connecter pour voir notre discussion ?');
    expect(s.messagerie.envoyerRelance(c1.id, ID_CLIENT_DEMO, r.message)).toBeNull();
    expect(s.socle.etat().boiteEnvoi[0]).toMatchObject({ canal: 'whatsapp' });
    // Le professionnel ne peut pas relancer Mireille, qui ne l'a pas autorisé (sauf après acceptation).
    expect(s.messagerie.preparerRelance(c1.id, ID_PRO_B, 'https://x/').ok).toBe(false);
  });

  it('bloquer : l\'autre ne peut plus écrire ; débloquer rétablit', async () => {
    const s = await avecMessagerie();
    const c = s.messagerie.duCouple('cli-7', 'pro-19')!;
    expect(s.messagerie.bloquer(c.id, 'cli-7', true)).toBeNull();
    expect(s.messagerie.envoyer('cli-7', 'pro-19', 'pro', 'Envoyez l\'argent', [], 'b1')).toMatchObject({ ok: false, raison: expect.stringContaining('ne souhaite plus') });
    expect(s.messagerie.bloquer(c.id, 'pro-a', true)).not.toBeNull();
    s.messagerie.bloquer(c.id, 'cli-7', false);
    expect(s.messagerie.envoyer('cli-7', 'pro-19', 'pro', 'Bonjour', [], 'b2').ok).toBe(true);
  });

  it('stockage plein : message clair, rien n\'est enregistré à moitié', async () => {
    const s = await avecMessagerie();
    const avant = s.messagerie.duCouple(ID_CLIENT_DEMO, ID_PRO_B)!.messages.length;
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function () {
      throw new DOMException('plein', 'QuotaExceededError');
    };
    try {
      const r = s.messagerie.envoyer(ID_CLIENT_DEMO, ID_PRO_B, 'client', 'Photo', [{ id: 'p', source: 'appareil', dataUrl: 'data:image/jpeg;base64,' + 'A'.repeat(1000), octets: 1030 }], 'plein');
      expect(r).toMatchObject({ ok: false, stockagePlein: true });
    } finally {
      Storage.prototype.setItem = original;
    }
    expect(s.messagerie.duCouple(ID_CLIENT_DEMO, ID_PRO_B)!.messages.length).toBe(avant);
  });

  it('jeu de démo : au moins 5 conversations variées et les préférences de relance', async () => {
    const s = await avecMessagerie();
    const toutes = s.messagerie.toutes();
    expect(toutes.length).toBeGreaterThanOrEqual(5);
    expect(toutes.some((c) => c.messages.some((m) => m.photos?.length) && !c.messages.some((m) => m.etape))).toBe(true);
    expect(s.crm.etat().devis.some((d) => d.statut === 'modification_demandee')).toBe(true);
    expect(s.messagerie.totalNonLus(ID_PRO_A)).toBeGreaterThan(0);
    expect(s.moderation.signalements().some((x) => x.cible.type === 'conversation')).toBe(true);
    expect(s.messagerie.relanceAutorisee(ID_PRO_B)).toBe(true);
    expect(s.messagerie.relanceAutorisee(ID_PRO_A)).toBe(false);
  });
});
