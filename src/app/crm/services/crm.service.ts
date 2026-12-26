import { computed, inject, Injectable, signal } from '@angular/core';
import { BusEvenements } from '../../socle/bus.service';
import { Communication } from '../../socle/communication.service';
import { Comptes } from '../../socle/comptes.service';
import { DocumentPartage, EvenementDe, LigneDocument, Devise } from '../../socle/evenements';
import { Horloge } from '../../socle/horloge.service';
import { Commune } from '../../socle/referentiel/communes';
import { formatTelephone, normaliserTelephone } from '../../socle/referentiel/telephone';
import { Reseau, Resultat } from '../../socle/reseau.service';
import { formatDateHeure, heureDe } from '../../socle/temps';
import { EtatCrmService } from '../etat-crm';
import { Devis, EtatCrm, Facture, FicheClient, LienPartage, ParametresPro, RendezVous } from '../modeles';
import { ApercuLien, apercuLien, lienReutilisable, lienValide, messagePrerempli, nouveauLien } from '../regles/partage';
import { VueDocument, vueDevis, vueFacture } from '../regles/vue-document';
import { Acces, filtrerPourPro, lirePourPro } from '../regles/acces';
import { devisAttendReponse, devisModifiable, devisPeutPasser, devisVersFacture, encaisser, nouvelleVersion, peutCreerVersion, prochainNumero, totalLignes, verifierCommentaireModification, verifierLignes, versionDe } from '../regles/documents';
import { integrerDemandeAcceptee, ResultatIntegration, verifierAjoutManuel } from '../regles/fiches';
import { rappelsDus } from '../regles/planning';

export interface SaisieDevis {
  ficheId: string;
  objet: string;
  lignes: LigneDocument[];
  devise: Devise;
}

const ACTION_AJOUT_CLIENT = 'crm.ajouterClient';
const ACTION_ENREGISTRER_DEVIS = 'crm.enregistrerDevis';

interface ChargeAjoutClient {
  cle: string;
  proCompteId: string;
  nom: string;
  telephone: string;
  commune: Commune;
}

interface ChargeDevis extends SaisieDevis {
  cle: string;
  proCompteId: string;
  envoyer: boolean;
}

/**
 * Servisûr Pro : fichier clients, planning, devis, factures (FP7, FP8, FP10, FP13).
 * Toute lecture passe par le professionnel connecté (cloisonnement R7, FA8).
 */
@Injectable({ providedIn: 'root' })
export class Crm {
  private readonly crm = inject(EtatCrmService);
  private readonly bus = inject(BusEvenements);
  private readonly comptes = inject(Comptes);
  private readonly com = inject(Communication);
  private readonly horloge = inject(Horloge);
  private readonly reseau = inject(Reseau);

  readonly etat = this.crm.etat;
  /** Professionnel connecté (undefined pour tout autre rôle). */
  readonly proId = computed(() => {
    const c = this.comptes.courant();
    return c?.role === 'pro' ? c.id : undefined;
  });

  readonly fiches = computed(() => filtrerPourPro(this.etat().fiches, this.proId()).sort((a, b) => a.nom.localeCompare(b.nom)));
  readonly rendezVous = computed(() => filtrerPourPro(this.etat().rendezVous, this.proId()));
  readonly devis = computed(() => filtrerPourPro(this.etat().devis, this.proId()).sort((a, b) => b.creeLe.localeCompare(a.creeLe)));
  readonly factures = computed(() => filtrerPourPro(this.etat().factures, this.proId()).sort((a, b) => b.emiseLe.localeCompare(a.emiseLe)));
  readonly parametres = computed(() => this.parametresDe(this.proId() ?? ''));

  /** Dernière intégration d'une demande acceptée, pour l'afficher visiblement (FP13). */
  readonly derniereIntegration = signal<(ResultatIntegration & { demandeId: string }) | null>(null);

  constructor() {
    this.reseau.enregistrer<ChargeAjoutClient>(ACTION_AJOUT_CLIENT, (c) => this.creerFicheManuelle(c));
    this.reseau.enregistrer<ChargeDevis>(ACTION_ENREGISTRER_DEVIS, (c) => this.creerDevis(c));
  }

  // --- Lecture cloisonnée -------------------------------------------------

  fiche(id: string): Acces<FicheClient> {
    return lirePourPro(this.etat().fiches, id, this.proId());
  }
  unDevis(id: string): Acces<Devis> {
    return lirePourPro(this.etat().devis, id, this.proId());
  }
  uneFacture(id: string): Acces<Facture> {
    return lirePourPro(this.etat().factures, id, this.proId());
  }
  unRdv(id: string): Acces<RendezVous> {
    return lirePourPro(this.etat().rendezVous, id, this.proId());
  }

  ficheDeDemande(demandeId: string): FicheClient | undefined {
    return this.fiches().find((f) => f.demandes.includes(demandeId));
  }
  rdvDeDemande(demandeId: string): RendezVous | undefined {
    return this.rendezVous().find((r) => r.demandeId === demandeId);
  }
  nomFiche(id: string): string {
    return this.etat().fiches.find((f) => f.id === id)?.nom ?? 'Client supprimé';
  }

  parametresDe(proCompteId: string): ParametresPro {
    return this.etat().parametres.find((p) => p.proCompteId === proCompteId) ?? { proCompteId, compteurs: {} };
  }

  // --- FP13 : intégration d'une demande acceptée ----------------------------

  integrer(e: EvenementDe<'DemandeAcceptee'>): ResultatIntegration {
    let res!: ResultatIntegration;
    this.crm.modifier((etat) => {
      res = integrerDemandeAcceptee(etat, e, this.horloge.maintenant(), (p) => this.crm.id(p));
      return res.etat;
    });
    if (res.issue !== 'deja_traitee') {
      this.derniereIntegration.set({ ...res, demandeId: e.demandeId });
      const texte =
        res.issue === 'creee'
          ? `Fiche client créée pour ${res.fiche.nom} et rendez-vous ajouté au ${formatDateHeure(res.rendezVous.date)}.`
          : `Fiche de ${res.fiche.nom} complétée (numéro déjà connu) et rendez-vous ajouté au ${formatDateHeure(res.rendezVous.date)}.`;
      this.com.notifier(e.proCompteId, texte, `/espace-pro/clients/${res.fiche.id}`);
    }
    return res;
  }

  // --- FP10 : fichier clients ------------------------------------------------

  verifierAjout(s: { nom: string; telephone: string; commune: string; accord: boolean }) {
    return verifierAjoutManuel(this.etat(), this.proId() ?? '', s);
  }

  ajouterClient(s: { nom: string; telephone: string; commune: Commune; accord: boolean }, cle: string): { ok: true; reseau: Resultat } | { ok: false; erreurs: Record<string, string> } {
    const proCompteId = this.proId();
    if (!proCompteId) return { ok: false, erreurs: { nom: 'Réservé aux professionnels.' } };
    const erreurs = this.verifierAjout(s);
    if (Object.keys(erreurs).length) return { ok: false, erreurs: erreurs as Record<string, string> };
    const reseau = this.reseau.executer<ChargeAjoutClient>({
      cle: `client:${cle}`,
      type: ACTION_AJOUT_CLIENT,
      charge: { cle, proCompteId, nom: s.nom.trim(), telephone: normaliserTelephone(s.telephone), commune: s.commune },
      description: `Ajout du client ${s.nom.trim()}`,
    });
    return { ok: true, reseau };
  }

  ficheParCle(cle: string): FicheClient | undefined {
    return this.etat().fiches.find((f) => f.id === `fiche-${cle}`);
  }

  private creerFicheManuelle(c: ChargeAjoutClient): void {
    const id = `fiche-${c.cle}`;
    if (this.etat().fiches.some((f) => f.id === id || (f.proCompteId === c.proCompteId && f.telephone === c.telephone))) return;
    const maintenant = this.horloge.maintenant();
    const fiche: FicheClient = {
      id,
      proCompteId: c.proCompteId,
      nom: c.nom,
      telephone: c.telephone,
      commune: c.commune,
      origine: 'manuel',
      accordAtteste: { date: maintenant },
      demandes: [],
      creeLe: maintenant,
      majLe: maintenant,
    };
    this.crm.modifier((e) => ({ ...e, fiches: [...e.fiches, fiche] }));
  }

  /** Suppression sur demande (R9, FA17) : la fiche et ses rendez-vous à venir disparaissent ; les factures émises restent. */
  supprimerFiche(id: string): string | null {
    const a = this.fiche(id);
    if (a.statut !== 'ok') return 'Accès refusé.';
    this.crm.modifier((e) => ({
      ...e,
      fiches: e.fiches.filter((f) => f.id !== id),
      rendezVous: e.rendezVous.filter((r) => r.ficheId !== id || r.statut !== 'prevu'),
      devis: e.devis.filter((d) => d.ficheId !== id || d.statut === 'accepte'),
    }));
    return null;
  }

  // --- FP7 : planning ----------------------------------------------------------

  ajouterRdv(s: { ficheId: string; date: string; objet: string; lieu: string }): string | null {
    const a = this.fiche(s.ficheId);
    if (a.statut !== 'ok') return 'Choisissez un client de votre fichier.';
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s.date)) return 'Choisissez une date et une heure.';
    if (s.objet.trim().length < 3) return "Indiquez l'objet du rendez-vous.";
    const rdv: RendezVous = {
      id: this.crm.id('rdv'),
      proCompteId: a.valeur.proCompteId,
      ficheId: s.ficheId,
      date: s.date,
      dureeMinutes: 60,
      objet: s.objet.trim(),
      lieu: s.lieu.trim() || a.valeur.commune,
      statut: 'prevu',
      rappelEnvoye: false,
    };
    this.crm.modifier((e) => ({ ...e, rendezVous: [...e.rendezVous, rdv] }));
    this.verifierRappels();
    return null;
  }

  /** Rendez-vous terminé. S'il vient d'une demande, la marketplace en est informée (prestation réalisée). */
  terminerRdv(id: string): string | null {
    const a = this.unRdv(id);
    if (a.statut !== 'ok') return 'Accès refusé.';
    if (a.valeur.statut !== 'prevu') return 'Ce rendez-vous est déjà clos.';
    this.majRdv(id, { statut: 'termine' });
    if (a.valeur.demandeId) this.bus.publier({ type: 'RendezVousTermine', demandeId: a.valeur.demandeId, proCompteId: a.valeur.proCompteId });
    return null;
  }

  annulerRdv(id: string): string | null {
    const a = this.unRdv(id);
    if (a.statut !== 'ok') return 'Accès refusé.';
    if (a.valeur.statut !== 'prevu') return 'Ce rendez-vous est déjà clos.';
    this.majRdv(id, { statut: 'annule' });
    if (a.valeur.demandeId) this.bus.publier({ type: 'RendezVousAnnule', demandeId: a.valeur.demandeId, proCompteId: a.valeur.proCompteId });
    return null;
  }

  majRdvDeDemande(demandeId: string, statut: RendezVous['statut']): void {
    const r = this.etat().rendezVous.find((x) => x.demandeId === demandeId);
    if (r && r.statut === 'prevu') this.majRdv(r.id, { statut });
  }

  /** Rappel la veille, déclenché par l'horloge simulée. */
  verifierRappels(): number {
    const dus = rappelsDus(this.etat().rendezVous, this.horloge.maintenant());
    for (const r of dus) {
      const fiche = this.etat().fiches.find((f) => f.id === r.ficheId);
      const pro = this.comptes.parId(r.proCompteId);
      this.majRdv(r.id, { rappelEnvoye: true });
      this.com.notifier(r.proCompteId, `Rappel : demain à ${heureDe(r.date)}, ${r.objet} chez ${fiche?.nom ?? 'un client'} (${r.lieu}).`, `/espace-pro/planning`);
      if (pro) {
        this.com.envoyer({ canal: 'whatsapp', a: pro.telephone, objet: 'Rappel de rendez-vous', corps: `Servisûr Pro : demain à ${heureDe(r.date)}, ${r.objet} chez ${fiche?.nom ?? 'un client'}, ${r.lieu}.` });
      }
      if (fiche && pro) {
        this.com.envoyer({ canal: 'whatsapp', a: fiche.telephone, objet: 'Rappel de rendez-vous', corps: `Rappel : ${pro.nom} passe demain à ${heureDe(r.date)} pour « ${r.objet} ». Contact : ${formatTelephone(pro.telephone)}.` });
      }
    }
    return dus.length;
  }

  private majRdv(id: string, champs: Partial<RendezVous>): void {
    this.crm.modifier((e) => ({ ...e, rendezVous: e.rendezVous.map((r) => (r.id === id ? { ...r, ...champs } : r)) }));
  }

  // --- FP8 : devis et factures -------------------------------------------------

  verifierDevis(s: SaisieDevis): string | null {
    if (this.fiche(s.ficheId).statut !== 'ok') return 'Choisissez un client de votre fichier.';
    if (s.objet.trim().length < 3) return "Indiquez l'objet du devis.";
    return verifierLignes(s.lignes);
  }

  /** Crée un devis (brouillon ou envoyé). Hors ligne, il part au retour du réseau, une seule fois. */
  enregistrerDevis(s: SaisieDevis, envoyer: boolean, cle: string): { ok: true; reseau: Resultat } | { ok: false; raison: string } {
    const proCompteId = this.proId();
    if (!proCompteId) return { ok: false, raison: 'Réservé aux professionnels.' };
    const erreur = this.verifierDevis(s);
    if (erreur) return { ok: false, raison: erreur };
    const reseau = this.reseau.executer<ChargeDevis>({
      cle: `devis:${cle}`,
      type: ACTION_ENREGISTRER_DEVIS,
      charge: { ...s, lignes: s.lignes.map((l) => ({ ...l })), cle, proCompteId, envoyer },
      description: `Devis pour ${this.nomFiche(s.ficheId)}`,
    });
    return { ok: true, reseau };
  }

  devisParCle(cle: string): Devis | undefined {
    return this.etat().devis.find((d) => d.id === `devis-${cle}`);
  }

  private creerDevis(c: ChargeDevis): void {
    const id = `devis-${c.cle}`;
    if (this.etat().devis.some((d) => d.id === id)) return;
    const maintenant = this.horloge.maintenant();
    let devis!: Devis;
    this.crm.modifier((e) => {
      const { numero, params } = prochainNumero(this.parametresDe(c.proCompteId), 'D', maintenant);
      devis = {
        id,
        proCompteId: c.proCompteId,
        numero,
        ficheId: c.ficheId,
        objet: c.objet.trim(),
        lignes: c.lignes,
        devise: c.devise,
        statut: 'brouillon',
        creeLe: maintenant,
      };
      return { ...remplacerParametres(e, params), devis: [...e.devis, devis] };
    });
    if (c.envoyer) this.envoyerDevis(id, c.proCompteId);
  }

  modifierDevis(id: string, s: SaisieDevis): string | null {
    const a = this.unDevis(id);
    if (a.statut !== 'ok') return 'Accès refusé.';
    if (!devisModifiable(a.valeur)) return 'Un devis envoyé ne se modifie plus.';
    const erreur = this.verifierDevis(s);
    if (erreur) return erreur;
    this.majDevis(id, { ficheId: s.ficheId, objet: s.objet.trim(), lignes: s.lignes.map((l) => ({ ...l })), devise: s.devise });
    return null;
  }

  /** Envoie le devis : dans l'espace du client qui a un compte ; sinon le professionnel le partage sur WhatsApp (R15). */
  envoyerDevis(id: string, proCompteId = this.proId()): string | null {
    const d = this.etat().devis.find((x) => x.id === id);
    if (!d || d.proCompteId !== proCompteId) return 'Accès refusé.';
    if (!devisPeutPasser(d.statut, 'envoye')) return 'Ce devis a déjà été envoyé.';
    const maintenant = this.horloge.maintenant();
    this.majDevis(id, { statut: 'envoye', envoyeLe: maintenant });
    const fiche = this.etat().fiches.find((f) => f.id === d.ficheId);
    const pro = this.comptes.parId(d.proCompteId);
    if (fiche?.clientCompteId) {
      this.bus.publier({ type: 'DevisEnvoye', document: this.versDocument({ ...d, statut: 'envoye', envoyeLe: maintenant }, fiche.clientCompteId) });
      const v = versionDe(d) > 1 ? ` (version ${versionDe(d)})` : '';
      this.com.notifier(fiche.clientCompteId, `${pro?.nom} vous a envoyé le devis ${d.numero}${v}.`, `/mes-documents?devis=${d.id}`);
    }
    // Client hors plateforme : le professionnel le partage lui-même sur WhatsApp (R15).
    return null;
  }

  /** Réponse déclarée par le professionnel pour un client hors plateforme. */
  declarerReponseDevis(id: string, accepte: boolean): string | null {
    const err = this.verifierDeclaration(id);
    return err ?? this.repondreDevis(id, accepte, 'pro');
  }

  /** Client hors plateforme : le professionnel enregistre sa demande de modification (R19). */
  declarerModification(id: string, commentaire: string): string | null {
    const err = this.verifierDeclaration(id);
    return err ?? this.recevoirModification(id, commentaire, 'pro');
  }

  private verifierDeclaration(id: string): string | null {
    const a = this.unDevis(id);
    if (a.statut !== 'ok') return 'Accès refusé.';
    const fiche = this.etat().fiches.find((f) => f.id === a.valeur.ficheId);
    if (fiche?.clientCompteId) return 'Ce client a un compte : c\'est à lui de répondre depuis son espace.';
    return null;
  }

  /** Réponse du client depuis son espace (reçue par événement). Une ancienne version ne peut pas être acceptée (R19). */
  repondreDevis(id: string, accepte: boolean, par: 'client' | 'pro'): string | null {
    const d = this.etat().devis.find((x) => x.id === id);
    if (!d) return 'Devis introuvable.';
    if (d.remplacePar) return 'Cette version a été remplacée : seule la dernière version peut recevoir une réponse.';
    const vers = accepte ? 'accepte' : 'refuse';
    if (!devisPeutPasser(d.statut, vers)) return 'Ce devis a déjà reçu une réponse.';
    this.majDevis(id, { statut: vers, reponse: { date: this.horloge.maintenant(), par } });
    if (par === 'client') {
      this.com.notifier(d.proCompteId, `${this.nomFiche(d.ficheId)} a ${accepte ? 'accepté' : 'refusé'} le devis ${d.numero}.`, `/espace-pro/devis/${d.id}`);
    }
    return null;
  }

  /** R19 : demande de modification, avec commentaire obligatoire. Le professionnel crée ensuite une nouvelle version. */
  recevoirModification(id: string, commentaire: string, par: 'client' | 'pro'): string | null {
    const d = this.etat().devis.find((x) => x.id === id);
    if (!d) return 'Devis introuvable.';
    const err = verifierCommentaireModification(commentaire);
    if (err) return err;
    if (!devisAttendReponse(d)) return 'Ce devis a déjà reçu une réponse.';
    const maintenant = this.horloge.maintenant();
    this.majDevis(id, { statut: 'modification_demandee', reponse: { date: maintenant, par }, modification: { commentaire: commentaire.trim(), date: maintenant, par } });
    if (par === 'client') {
      this.com.notifier(d.proCompteId, `${this.nomFiche(d.ficheId)} demande une modification du devis ${d.numero} : « ${commentaire.trim()} »`, `/espace-pro/devis/${d.id}`);
    }
    return null;
  }

  /** R19 : crée la version suivante (brouillon) d'un devis dont la modification est demandée. */
  creerNouvelleVersion(id: string): { ok: true; devis: Devis } | { ok: false; raison: string } {
    const a = this.unDevis(id);
    if (a.statut !== 'ok') return { ok: false, raison: 'Accès refusé.' };
    if (a.valeur.remplacePar) return { ok: true, devis: this.etat().devis.find((d) => d.id === a.valeur.remplacePar)! };
    if (!peutCreerVersion(a.valeur)) return { ok: false, raison: 'Une nouvelle version suit une demande de modification du client.' };
    const { ancienne, nouvelle } = nouvelleVersion(a.valeur, `${a.valeur.id}-v${versionDe(a.valeur) + 1}`, this.horloge.maintenant());
    this.crm.modifier((e) => ({ ...e, devis: [...e.devis.map((d) => (d.id === ancienne.id ? ancienne : d)), nouvelle] }));
    return { ok: true, devis: nouvelle };
  }

  /** R10 : le devis accepté devient une facture, sans ressaisie. */
  facturerDevis(id: string): { ok: true; facture: Facture } | { ok: false; raison: string } {
    const a = this.unDevis(id);
    if (a.statut !== 'ok') return { ok: false, raison: 'Accès refusé.' };
    const d = a.valeur;
    if (d.factureId) return { ok: false, raison: 'Ce devis a déjà sa facture.' };
    if (d.statut !== 'accepte') return { ok: false, raison: 'Seul un devis accepté devient une facture.' };
    const fiche = this.etat().fiches.find((f) => f.id === d.ficheId);
    const pro = this.comptes.parId(d.proCompteId);
    if (!fiche || !pro) return { ok: false, raison: 'Client introuvable.' };
    const maintenant = this.horloge.maintenant();
    let facture!: Facture;
    this.crm.modifier((e) => {
      const params = this.parametresDe(d.proCompteId);
      const { numero, params: p2 } = prochainNumero(params, 'F', maintenant);
      facture = devisVersFacture(
        d,
        this.crm.id('fact'),
        numero,
        maintenant,
        { nom: pro.nom, telephone: pro.telephone, commune: pro.commune, immatriculation: params.immatriculation },
        { nom: fiche.nom, telephone: fiche.telephone, commune: fiche.commune },
      );
      return {
        ...remplacerParametres(e, p2),
        factures: [...e.factures, facture],
        devis: e.devis.map((x) => (x.id === d.id ? { ...x, factureId: facture.id } : x)),
      };
    });
    if (fiche.clientCompteId) {
      this.bus.publier({ type: 'FactureEmise', document: this.versDocument(facture, fiche.clientCompteId) });
      this.com.notifier(fiche.clientCompteId, `${pro.nom} vous a transmis la facture ${facture.numero}.`, '/mes-documents');
    }
    return { ok: true, facture };
  }

  /** R13 : l'encaissement est déclaré par le professionnel. */
  declarerEncaissement(id: string): string | null {
    const a = this.uneFacture(id);
    if (a.statut !== 'ok') return 'Accès refusé.';
    if (a.valeur.encaisseLe) return 'Encaissement déjà déclaré.';
    const f = encaisser(a.valeur, this.horloge.maintenant());
    this.crm.modifier((e) => ({ ...e, factures: e.factures.map((x) => (x.id === id ? f : x)) }));
    const fiche = this.etat().fiches.find((x) => x.id === f.ficheId);
    this.bus.publier({ type: 'FactureEncaissee', factureId: id, proCompteId: f.proCompteId, clientCompteId: fiche?.clientCompteId });
    return null;
  }

  modifierImmatriculation(valeur: string): void {
    const proCompteId = this.proId();
    if (!proCompteId) return;
    const params = { ...this.parametresDe(proCompteId), immatriculation: valeur.trim() || undefined };
    this.crm.modifier((e) => remplacerParametres(e, params));
  }

  /**
   * R15 : prépare le partage WhatsApp d'un document du professionnel connecté. Crée un lien temporaire
   * (ou réutilise celui qui est encore valide) et le message prérempli, que le professionnel relit.
   */
  preparerPartage(type: 'devis' | 'facture', id: string, adresseBase: string, domaine: string):
    | { ok: true; lien: LienPartage; url: string; message: string; apercu: ApercuLien; client: { nom: string; telephone: string }; numero: string }
    | { ok: false; raison: string } {
    const acces = type === 'devis' ? this.unDevis(id) : this.uneFacture(id);
    if (acces.statut !== 'ok') return { ok: false, raison: acces.statut === 'refuse' ? 'Accès refusé.' : 'Document introuvable.' };
    const doc = acces.valeur;
    const fiche = this.etat().fiches.find((f) => f.id === doc.ficheId);
    const pro = this.comptes.parId(doc.proCompteId);
    const maintenant = this.horloge.maintenant();
    let lien = lienReutilisable(this.etat().liensPartage, type, id, maintenant);
    if (!lien) {
      const nouveau = nouveauLien(type, id, doc.proCompteId, maintenant, this.crm.id('lien'));
      this.crm.modifier((e) => ({ ...e, liensPartage: [nouveau, ...e.liensPartage] }));
      lien = nouveau;
    }
    const url = `${adresseBase}#/document/${lien.jeton}`;
    const total = 'total' in doc ? doc.total : totalLignes(doc.lignes);
    const client = { nom: fiche?.nom ?? '', telephone: fiche?.telephone ?? '' };
    return {
      ok: true, lien, url, numero: doc.numero, client,
      message: messagePrerempli({ type, numero: doc.numero, total, devise: doc.devise, clientNom: client.nom, proNom: pro?.nom ?? '', url }),
      apercu: apercuLien(type, pro?.nom ?? '', domaine),
    };
  }

  /** Le professionnel a relu le message et appuie sur Envoyer (WhatsApp simulé : rien ne part). */
  envoyerPartage(type: 'devis' | 'facture', id: string, message: string): string | null {
    const acces = type === 'devis' ? this.unDevis(id) : this.uneFacture(id);
    if (acces.statut !== 'ok') return 'Accès refusé.';
    if (!message.trim()) return 'Le message est vide.';
    const fiche = this.etat().fiches.find((f) => f.id === acces.valeur.ficheId);
    const pro = this.comptes.parId(acces.valeur.proCompteId);
    this.com.envoyer({
      canal: 'whatsapp', de: pro?.telephone, a: fiche?.telephone ?? '',
      objet: `${type === 'devis' ? 'Devis' : 'Facture'} ${acces.valeur.numero} partagé par WhatsApp`, corps: message.trim(),
    });
    return null;
  }

  /** Lecture publique d'un document par son lien, sans compte (R15). */
  lirePartage(jeton: string):
    | { statut: 'valide'; vue: VueDocument; lien: LienPartage }
    | { statut: 'expire'; lien: LienPartage; proNom: string }
    | { statut: 'inconnu' } {
    const lien = this.etat().liensPartage.find((l) => l.jeton === jeton);
    if (!lien) return { statut: 'inconnu' };
    const proNom = this.comptes.nom(lien.proCompteId);
    if (!lienValide(lien, this.horloge.maintenant())) return { statut: 'expire', lien, proNom };
    if (lien.type === 'facture') {
      const f = this.etat().factures.find((x) => x.id === lien.documentId);
      return f ? { statut: 'valide', vue: vueFacture(f), lien } : { statut: 'inconnu' };
    }
    const d = this.etat().devis.find((x) => x.id === lien.documentId);
    if (!d) return { statut: 'inconnu' };
    const fiche = this.etat().fiches.find((x) => x.id === d.ficheId);
    return { statut: 'valide', vue: vueDevis(d, this.comptes.parId(d.proCompteId), fiche, this.parametresDe(d.proCompteId).immatriculation), lien };
  }


  private majDevis(id: string, champs: Partial<Devis>): void {
    this.crm.modifier((e) => ({ ...e, devis: e.devis.map((d) => (d.id === id ? { ...d, ...champs } : d)) }));
  }

  private versDocument(d: Devis | Facture, clientCompteId: string): DocumentPartage {
    const estFacture = 'emiseLe' in d;
    return {
      id: d.id,
      type: estFacture ? 'facture' : 'devis',
      numero: d.numero,
      proCompteId: d.proCompteId,
      proNom: this.comptes.nom(d.proCompteId),
      clientCompteId,
      lignes: d.lignes.map((l) => ({ ...l })),
      devise: d.devise,
      total: totalLignes(d.lignes),
      date: estFacture ? d.emiseLe : (d.envoyeLe ?? d.creeLe),
      statut: estFacture ? (d.encaisseLe ? 'encaissee' : 'emise') : d.statut,
      ...(estFacture ? {} : { version: versionDe(d), remplaceId: d.remplaceId }),
    };
  }
}

function remplacerParametres(e: EtatCrm, p: ParametresPro): EtatCrm {
  const autres = e.parametres.filter((x) => x.proCompteId !== p.proCompteId);
  return { ...e, parametres: [...autres, p] };
}
