import { computed, inject, Injectable } from '@angular/core';
import { BusEvenements } from './bus.service';
import { Communication } from './communication.service';
import { EtatSocleService } from './etat-socle';
import { Commune } from './referentiel/communes';
import { normaliserTelephone } from './referentiel/telephone';
import { Reseau } from './reseau.service';
import {
  compteParTelephone,
  ErreursInscription,
  SaisieInscription,
  TEXTE_CONSENTEMENT,
  verifierInscription,
} from './regles/comptes';
import { creerOtp, OTP_DUREE_MINUTES, VerdictOtp, verifierOtp } from './regles/otp';
import { Compte, Role } from './socle.modeles';

export type ContributeurExport = (compteId: string) => Record<string, unknown>;

/** Comptes, session et droits liés aux données personnelles (R1, FA7, FA9). */
@Injectable({ providedIn: 'root' })
export class Comptes {
  private readonly socle = inject(EtatSocleService);
  private readonly bus = inject(BusEvenements);
  private readonly com = inject(Communication);
  private readonly reseau = inject(Reseau);
  private readonly contributeurs: ContributeurExport[] = [];

  readonly tous = computed(() => this.socle.etat().comptes);
  readonly courant = computed(() => {
    const id = this.socle.etat().sessionCompteId;
    return this.tous().find((c) => c.id === id && c.statut !== 'supprime');
  });
  readonly role = computed<Role | 'visiteur'>(() => this.courant()?.role ?? 'visiteur');

  parId(id: string): Compte | undefined {
    return this.tous().find((c) => c.id === id);
  }

  nom(id: string): string {
    return this.parId(id)?.nom ?? 'Utilisateur inconnu';
  }

  connecter(compteId: string | null): void {
    this.socle.modifier((s) => ({ ...s, sessionCompteId: compteId }));
  }

  inscrire(saisie: SaisieInscription): { ok: true; compte: Compte } | { ok: false; erreurs: ErreursInscription } {
    const comptes = this.tous();
    const erreurs = verifierInscription(comptes, saisie);
    const existant = compteParTelephone(comptes, saisie.telephone);
    if (existant) {
      // FA11 : la tentative est signalée à l'administrateur.
      const id = this.socle.id('dbl');
      this.socle.modifier((s) => ({
        ...s,
        tentativesDoublon: [
          { id, telephone: normaliserTelephone(saisie.telephone), nom: saisie.nom.trim(), date: s.horloge, compteExistantId: existant.id },
          ...s.tentativesDoublon,
        ],
      }));
    }
    if (Object.keys(erreurs).length) return { ok: false, erreurs };

    const id = this.socle.id(saisie.role === 'pro' ? 'pro' : 'cli');
    const maintenant = this.socle.etat().horloge;
    const compte: Compte = {
      id,
      role: saisie.role,
      nom: saisie.nom.trim(),
      telephone: normaliserTelephone(saisie.telephone),
      commune: saisie.commune as Commune,
      statut: 'a_activer',
      telephoneConfirme: false,
      consentement: { donne: true, date: maintenant, texte: TEXTE_CONSENTEMENT },
      creeLe: maintenant,
    };
    this.socle.modifier((s) => ({ ...s, comptes: [...s.comptes, compte] }));
    this.bus.publier({ type: 'CompteCree', compteId: id, role: saisie.role });
    return { ok: true, compte };
  }

  /**
   * Envoie (ou renvoie) un code par SMS. FA5 : si l'envoi échoue (réseau coupé), l'utilisateur est
   * prévenu et peut réessayer ; un code n'est jamais mis en file d'attente, il expirerait.
   */
  envoyerCode(compteId: string): 'envoye' | 'echec' | 'impossible' {
    const c = this.parId(compteId);
    if (!c || c.statut === 'supprime' || c.statut === 'suspendu' || c.telephoneConfirme) return 'impossible';
    if (!this.reseau.enLigne()) return 'echec';
    const maintenant = this.socle.etat().horloge;
    const graine = Number(compteId.replace(/\D/g, '') || '1') * 7919 + this.socle.etat().boiteEnvoi.length;
    const otp = creerOtp(graine, maintenant);
    this.majCompte(compteId, { otp });
    this.com.envoyer({
      canal: 'sms',
      a: c.telephone,
      objet: 'Code de vérification Servisûr',
      corps: `Servisûr : votre code est ${otp.code}. Il est valable ${OTP_DUREE_MINUTES} minutes. Ne le communiquez à personne.`,
    });
    return 'envoye';
  }

  /** Vérifie le code saisi : le compte est activé et le numéro confirmé (R1). */
  verifierCode(compteId: string, saisie: string): VerdictOtp {
    const c = this.parId(compteId);
    if (!c) return { ok: false, raison: 'absent' };
    const v = verifierOtp(c.otp, saisie, this.socle.etat().horloge);
    if (!v.ok) {
      if (v.raison === 'faux' && c.otp) this.majCompte(compteId, { otp: { ...c.otp, essais: c.otp.essais + 1 } });
      return v;
    }
    const etaitAActiver = c.statut === 'a_activer';
    this.majCompte(compteId, { statut: etaitAActiver ? 'actif' : c.statut, telephoneConfirme: true, otp: undefined });
    if (etaitAActiver) this.com.notifier(compteId, 'Votre numéro est vérifié et votre compte activé. Bienvenue sur Servisûr.');
    return v;
  }

  retirerConsentement(compteId: string): void {
    const c = this.parId(compteId);
    if (!c) return;
    this.majCompte(compteId, { consentement: { ...c.consentement, donne: false, retireLe: this.socle.etat().horloge } });
  }

  redonnerConsentement(compteId: string): void {
    const maintenant = this.socle.etat().horloge;
    this.majCompte(compteId, { consentement: { donne: true, date: maintenant, texte: TEXTE_CONSENTEMENT } });
  }

  supprimer(compteId: string): void {
    this.majCompte(compteId, { statut: 'supprime', otp: undefined });
    this.bus.publier({ type: 'CompteSupprime', compteId });
    if (this.socle.etat().sessionCompteId === compteId) this.connecter(null);
  }

  suspendre(compteId: string): void {
    this.majCompte(compteId, { statut: 'suspendu' });
    this.bus.publier({ type: 'CompteSuspendu', compteId });
  }

  /** Les domaines déclarent ce qu'ils exportent pour un compte (droit d'accès, FA9). */
  ajouterContributeurExport(c: ContributeurExport): void {
    this.contributeurs.push(c);
  }

  exporter(compteId: string): Record<string, unknown> {
    const c = this.parId(compteId);
    const { otp: _otp, ...compte } = c ?? ({} as Compte);
    const donnees: Record<string, unknown> = { compte };
    for (const contrib of this.contributeurs) Object.assign(donnees, contrib(compteId));
    return {
      application: 'Servisûr (maquette, données fictives)',
      exporteLe: this.socle.etat().horloge,
      ...donnees,
    };
  }

  private majCompte(compteId: string, champs: Partial<Compte>): void {
    this.socle.modifier((s) => ({
      ...s,
      comptes: s.comptes.map((c) => (c.id === compteId ? { ...c, ...champs } : c)),
    }));
  }
}
