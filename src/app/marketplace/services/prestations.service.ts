import { computed, inject, Injectable } from '@angular/core';
import { PositionGps } from '../../socle/referentiel/plan';
import { BusEvenements } from '../../socle/bus.service';
import { Communication } from '../../socle/communication.service';
import { Comptes } from '../../socle/comptes.service';
import { Horloge } from '../../socle/horloge.service';
import { Commune } from '../../socle/referentiel/communes';
import { peutAgir } from '../../socle/regles/comptes';
import { Reseau, Resultat } from '../../socle/reseau.service';
import { formatDateHeure } from '../../socle/temps';
import { EtatMarketplaceService } from '../etat-marketplace';
import { Acteur, Metier, PhotoJointe, Prestation, StatutPrestation } from '../modeles';
import { appliquerTransition, verifierTransition } from '../regles/cycle-de-vie';

export interface SaisieDemande {
  proCompteId: string;
  metier: Metier;
  besoin: string;
  datePrevue: string;
  commune: Commune;
  quartier: string;
  repere: string;
  position?: PositionGps;
  /** Photos reprises de la conversation, si le client le souhaite. */
  photos?: PhotoJointe[];
}

interface ChargeEnvoi extends SaisieDemande {
  cle: string;
  clientCompteId: string;
}

interface ChargeTransition {
  prestationId: string;
  vers: StatutPrestation;
  acteur: Acteur;
}

export type ResultatAction = { ok: true; reseau: Resultat } | { ok: false; raison: string };

const ACTION_ENVOI = 'marketplace.envoyerDemande';
const ACTION_TRANSITION = 'marketplace.transition';

/** Demandes de prestation et leur cycle de vie (FP4, R3, R4). */
@Injectable({ providedIn: 'root' })
export class Prestations {
  private readonly mkt = inject(EtatMarketplaceService);
  private readonly bus = inject(BusEvenements);
  private readonly comptes = inject(Comptes);
  private readonly com = inject(Communication);
  private readonly horloge = inject(Horloge);
  private readonly reseau = inject(Reseau);

  readonly toutes = computed(() => this.mkt.etat().prestations);

  constructor() {
    this.reseau.enregistrer<ChargeEnvoi>(ACTION_ENVOI, (c) => this.creerDemande(c));
    this.reseau.enregistrer<ChargeTransition>(ACTION_TRANSITION, (c) => this.executerTransition(c));
  }

  parId(id: string): Prestation | undefined {
    return this.toutes().find((p) => p.id === id);
  }

  duClient(clientCompteId: string): Prestation[] {
    return this.toutes()
      .filter((p) => p.clientCompteId === clientCompteId)
      .sort((a, b) => b.creeLe.localeCompare(a.creeLe));
  }

  duPro(proCompteId: string): Prestation[] {
    return this.toutes()
      .filter((p) => p.proCompteId === proCompteId)
      .sort((a, b) => b.creeLe.localeCompare(a.creeLe));
  }

  verifierSaisie(s: SaisieDemande): Partial<Record<keyof SaisieDemande, string>> {
    const e: Partial<Record<keyof SaisieDemande, string>> = {};
    if (s.besoin.trim().length < 5) e.besoin = 'Décrivez votre besoin en quelques mots.';
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s.datePrevue)) e.datePrevue = 'Choisissez une date et une heure.';
    else if (s.datePrevue <= this.horloge.maintenant()) e.datePrevue = 'La date doit être dans le futur.';
    if (!s.commune) e.commune = 'Choisissez la commune.';
    if (s.quartier.trim().length < 2) e.quartier = 'Indiquez le quartier.';
    return e;
  }

  /**
   * Envoi d'une demande. La clé d'idempotence (une par saisie) garantit qu'un double clic
   * ou un renvoi au retour du réseau ne crée qu'une seule demande.
   */
  envoyerDemande(clientCompteId: string, saisie: SaisieDemande, cle: string): ResultatAction {
    if (!peutAgir(this.comptes.parId(clientCompteId))) return { ok: false, raison: 'Votre compte ne permet pas encore d\'envoyer une demande.' };
    const pro = this.comptes.parId(saisie.proCompteId);
    if (!pro || pro.statut !== 'actif') return { ok: false, raison: "Ce professionnel n'est pas disponible." };
    if (this.toutes().some((p) => p.cleEnvoi === cle)) return { ok: true, reseau: 'envoye' };
    const reseau = this.reseau.executer<ChargeEnvoi>({
      cle: `envoi:${cle}`,
      type: ACTION_ENVOI,
      charge: { ...saisie, cle, clientCompteId },
      description: `Demande à ${pro.nom}`,
    });
    return { ok: true, reseau };
  }

  /** Change le statut d'une prestation, si la règle le permet (sinon l'action est refusée). */
  changerStatut(prestationId: string, vers: StatutPrestation, acteur: Acteur, compteId: string): ResultatAction {
    const p = this.parId(prestationId);
    if (!p) return { ok: false, raison: 'Prestation introuvable.' };
    const proprietaire = acteur === 'pro' ? p.proCompteId : p.clientCompteId;
    if (proprietaire !== compteId) return { ok: false, raison: "Cette prestation ne vous concerne pas." };
    const v = verifierTransition(p, vers, acteur, this.horloge.maintenant());
    if (!v.ok) return v;
    const reseau = this.reseau.executer<ChargeTransition>({
      cle: `transition:${prestationId}:${vers}`,
      type: ACTION_TRANSITION,
      charge: { prestationId, vers, acteur },
      description: `${libelleAction(vers)} (${this.comptes.nom(acteur === 'pro' ? p.clientCompteId : p.proCompteId)})`,
    });
    return { ok: true, reseau };
  }

  private creerDemande(c: ChargeEnvoi): void {
    if (this.toutes().some((p) => p.cleEnvoi === c.cle)) return;
    const maintenant = this.horloge.maintenant();
    const p: Prestation = {
      id: this.mkt.id('dem'),
      clientCompteId: c.clientCompteId,
      proCompteId: c.proCompteId,
      metier: c.metier,
      besoin: c.besoin.trim(),
      datePrevue: c.datePrevue,
      commune: c.commune,
      quartier: c.quartier.trim(),
      repere: c.repere.trim(),
      position: c.position,
      photos: c.photos?.length ? c.photos : undefined,
      statut: 'envoyee',
      historique: [{ statut: 'envoyee', date: maintenant, par: 'client' }],
      creeLe: maintenant,
      cleEnvoi: c.cle,
    };
    this.mkt.modifier((e) => ({ ...e, prestations: [...e.prestations, p] }));
    this.com.notifier(p.proCompteId, `Nouvelle demande de ${this.comptes.nom(p.clientCompteId)} : ${p.besoin}`, `/espace-pro/demandes/${p.id}`);
    this.bus.publier({ type: 'DemandeEnvoyee', demandeId: p.id, proCompteId: p.proCompteId, clientCompteId: p.clientCompteId, besoin: p.besoin });
  }

  /** Idempotent : si la prestation est déjà dans l'état visé, rien ne se passe. */
  private executerTransition({ prestationId, vers, acteur }: ChargeTransition): void {
    const avant = this.parId(prestationId);
    if (!avant || avant.statut === vers) return;
    if (!verifierTransition(avant, vers, acteur, this.horloge.maintenant()).ok) return;
    const apres = appliquerTransition(avant, vers, acteur, this.horloge.maintenant());
    this.mkt.modifier((e) => ({ ...e, prestations: e.prestations.map((p) => (p.id === apres.id ? apres : p)) }));
    this.effetsDeTransition(apres, acteur);
  }

  private effetsDeTransition(p: Prestation, acteur: Acteur): void {
    const nomPro = this.comptes.nom(p.proCompteId);
    const nomClient = this.comptes.nom(p.clientCompteId);
    const lienClient = `/mes-demandes/${p.id}`;
    const lienPro = `/espace-pro/demandes/${p.id}`;
    const base = { demandeId: p.id, proCompteId: p.proCompteId, clientCompteId: p.clientCompteId };
    switch (p.statut) {
      case 'acceptee': {
        const client = this.comptes.parId(p.clientCompteId)!;
        this.com.notifier(p.clientCompteId, `${nomPro} a accepté votre demande : il prend la demande et la date du ${formatDateHeure(p.datePrevue)}. Le prix se fixe par son devis, s'il en envoie un. Vous pouvez maintenant l'appeler.`, lienClient);
        this.bus.publier({
          type: 'DemandeAcceptee',
          demandeId: p.id,
          proCompteId: p.proCompteId,
          client: { compteId: client.id, nom: client.nom, telephone: client.telephone, commune: client.commune },
          rendezVous: { date: p.datePrevue, commune: p.commune, quartier: p.quartier, repere: p.repere, objet: p.besoin },
        });
        break;
      }
      case 'refusee':
        this.com.notifier(p.clientCompteId, `${nomPro} n'est pas disponible pour votre demande. Cherchez un autre professionnel.`, lienClient);
        this.bus.publier({ type: 'DemandeRefusee', ...base });
        break;
      case 'annulee':
        if (acteur === 'client') this.com.notifier(p.proCompteId, `${nomClient} a annulé sa demande.`, lienPro);
        else this.com.notifier(p.clientCompteId, `${nomPro} a annulé la prestation.`, lienClient);
        this.bus.publier({ type: 'DemandeAnnulee', ...base, par: acteur });
        break;
      case 'realisee':
        this.com.notifier(p.clientCompteId, `${nomPro} a déclaré la prestation réalisée. Confirmez-la pour pouvoir donner votre avis.`, lienClient);
        this.bus.publier({ type: 'PrestationRealisee', ...base });
        break;
      case 'confirmee':
        this.com.notifier(p.proCompteId, `${nomClient} a confirmé la prestation. Elle compte dans votre réputation.`, lienPro);
        this.bus.publier({ type: 'PrestationConfirmee', ...base });
        break;
      default:
        break;
    }
  }
}

export function libelleAction(vers: StatutPrestation): string {
  switch (vers) {
    case 'acceptee': return 'Acceptation de la demande';
    case 'refusee': return 'Refus de la demande';
    case 'annulee': return 'Annulation';
    case 'realisee': return 'Déclaration de prestation réalisée';
    case 'confirmee': return 'Confirmation de la prestation';
    default: return 'Envoi';
  }
}
