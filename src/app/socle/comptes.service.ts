import { computed, inject, Injectable } from '@angular/core';
import { BusEvenements } from './bus.service';
import { Communication, NUMERO_SERVISUR } from './communication.service';
import { EtatSocleService } from './etat-socle';
import { Commune } from './referentiel/communes';
import { formatTelephone, normaliserTelephone } from './referentiel/telephone';
import {
  compteParTelephone,
  ErreursInscription,
  genererCode,
  SaisieInscription,
  TEXTE_CONSENTEMENT,
  verifierInscription,
} from './regles/comptes';
import { Compte, Role } from './socle.modeles';

export type ContributeurExport = (compteId: string) => Record<string, unknown>;

/** Comptes, session et droits liés aux données personnelles (R1, FA7, FA9). */
@Injectable({ providedIn: 'root' })
export class Comptes {
  private readonly socle = inject(EtatSocleService);
  private readonly bus = inject(BusEvenements);
  private readonly com = inject(Communication);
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
    const email = saisie.email.trim() || undefined;
    const compte: Compte = {
      id,
      role: saisie.role,
      nom: saisie.nom.trim(),
      telephone: normaliserTelephone(saisie.telephone),
      commune: saisie.commune as Commune,
      email,
      statut: 'a_activer',
      emailConfirme: false,
      telephoneConfirme: false,
      codeActivation: genererCode(Number(id.split('-')[1]) * 7919),
      consentement: { donne: true, date: maintenant, texte: TEXTE_CONSENTEMENT },
      creeLe: maintenant,
    };
    this.socle.modifier((s) => ({ ...s, comptes: [...s.comptes, compte] }));
    this.bus.publier({ type: 'CompteCree', compteId: id, role: saisie.role });
    if (email) this.envoyerCodeParEmail(compte);
    return { ok: true, compte };
  }

  envoyerCodeParEmail(compte: Compte): void {
    if (!compte.email || !compte.codeActivation) return;
    this.com.envoyer({
      canal: 'email',
      a: compte.email,
      objet: 'Votre code Servisûr',
      corps: `Bonjour ${compte.nom},\n\nVotre code d'activation est ${compte.codeActivation}.\nSaisissez-le dans l'application pour activer votre compte.`,
    });
  }

  /** Activation par le code reçu par e-mail. */
  activerParCode(compteId: string, code: string): boolean {
    const c = this.parId(compteId);
    if (!c || c.statut !== 'a_activer' || c.codeActivation !== code.trim()) return false;
    this.majCompte(compteId, { statut: 'actif', emailConfirme: true });
    this.notifierActivation(compteId);
    return true;
  }

  /**
   * Activation (ou confirmation du numéro) par WhatsApp : l'utilisateur envoie le code
   * depuis son WhatsApp au numéro de Servisûr. La réception est simulée.
   */
  confirmerParWhatsApp(compteId: string): boolean {
    const c = this.parId(compteId);
    if (!c || c.statut === 'supprime' || c.statut === 'suspendu') return false;
    const code = c.codeActivation ?? genererCode(Number(compteId.replace(/\D/g, '')) * 104729);
    this.com.envoyer({
      canal: 'whatsapp',
      sens: 'entrant',
      de: c.telephone,
      a: NUMERO_SERVISUR,
      objet: 'Message WhatsApp reçu par Servisûr',
      corps: `SERVISUR ${code}`,
    });
    const etaitAActiver = c.statut === 'a_activer';
    this.majCompte(compteId, { statut: 'actif', telephoneConfirme: true, codeActivation: code });
    this.com.envoyer({
      canal: 'whatsapp',
      a: c.telephone,
      objet: 'Numéro confirmé',
      corps: `Servisûr : votre numéro ${formatTelephone(c.telephone)} est confirmé.`,
    });
    if (etaitAActiver) this.notifierActivation(compteId);
    return true;
  }

  /** Code à envoyer par WhatsApp, créé si besoin (professionnel déjà activé par e-mail). */
  codePourWhatsApp(compteId: string): string {
    const c = this.parId(compteId);
    if (!c) return '';
    if (c.codeActivation) return c.codeActivation;
    const code = genererCode(Number(compteId.replace(/\D/g, '')) * 104729);
    this.majCompte(compteId, { codeActivation: code });
    return code;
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
    this.majCompte(compteId, { statut: 'supprime', email: undefined, codeActivation: undefined });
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
    const { codeActivation: _code, ...compte } = c ?? ({} as Compte);
    const donnees: Record<string, unknown> = { compte };
    for (const contrib of this.contributeurs) Object.assign(donnees, contrib(compteId));
    return {
      application: 'Servisûr (maquette, données fictives)',
      exporteLe: this.socle.etat().horloge,
      ...donnees,
    };
  }

  private notifierActivation(compteId: string): void {
    this.com.notifier(compteId, 'Votre compte est activé. Bienvenue sur Servisûr.');
  }

  private majCompte(compteId: string, champs: Partial<Compte>): void {
    this.socle.modifier((s) => ({
      ...s,
      comptes: s.comptes.map((c) => (c.id === compteId ? { ...c, ...champs } : c)),
    }));
  }
}
