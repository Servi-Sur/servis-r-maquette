import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Crm } from '../../crm/services/crm.service';
import { AvisService } from '../../marketplace/services/avis.service';
import { DocumentsClient } from '../../marketplace/services/documents-client.service';
import { Moderation } from '../../marketplace/services/moderation.service';
import { Profils } from '../../marketplace/services/profils.service';
import { Prestations } from '../../marketplace/services/prestations.service';
import { Horloge } from '../../socle/horloge.service';
import { Reseau } from '../../socle/reseau.service';
import { Store } from '../../socle/store';
import { ajouterHeures, ajouterJours, jourDe } from '../../socle/temps';
import { Retours } from '../../socle/ui/retours.service';
import { Demo, RoleDemo } from '../demo.service';
import { ID_ADMIN, ID_CLIENT_DEMO, ID_PRO_A } from '../donnees/personnes';

interface Contexte {
  demandeId?: string;
  ficheId?: string;
  devisId?: string;
  factureId?: string;
  noteAvant?: string;
  noteApres?: string;
  clientHorsLigne?: string;
}

export interface EtapeVisite {
  titre: string;
  role: RoleDemo;
  route: (c: Contexte) => string;
  /** Texte affiché une fois l'étape atteinte. */
  texte: (c: Contexte) => string;
  /** Vraie action, exécutée une seule fois quand on atteint l'étape en avançant. Renvoie un message d'erreur ou null. */
  action?: (c: Contexte) => string | null;
  panneau?: 'envoi' | 'journal' | null;
}

const CLE_DEMANDE = 'visite-guidee-demande';
const CLE_DEVIS = 'visite-guidee-devis';
const CLE_CLIENT = 'visite-guidee-client-hors-ligne';
const DOSSIER_A_VALIDER = 'pro-8';
const SIGNALEMENT_A_TRAITER = 'sig-1';

/** Visite guidée en 8 étapes, sur un jeu de démo propre, avec de vraies actions. */
@Injectable({ providedIn: 'root' })
export class Visite {
  private readonly store = inject(Store);
  private readonly demo = inject(Demo);
  private readonly router = inject(Router);
  private readonly retours = inject(Retours);
  private readonly prestations = inject(Prestations);
  private readonly crm = inject(Crm);
  private readonly avis = inject(AvisService);
  private readonly horloge = inject(Horloge);
  private readonly reseau = inject(Reseau);
  private readonly moderation = inject(Moderation);
  private readonly documentsClient = inject(DocumentsClient);
  private readonly profils = inject(Profils);

  readonly index = signal(-1);
  readonly active = computed(() => this.index() >= 0);
  readonly contexte = signal<Contexte>({});
  private faites = new Set<number>();
  private sauvegarde: string | null = null;

  readonly etapes: EtapeVisite[] = [
    {
      titre: 'Le client cherche un électricien et compare',
      role: 'client',
      route: () => '/recherche?metier=electricien&commune=Lemba',
      texte: () =>
        'Mireille Kabongo habite Lemba. Les électriciens de sa commune viennent en premier, puis ceux des communes voisines. Badge, note, nombre d\'avis et de prestations confirmées sont visibles dès la liste pour comparer.',
    },
    {
      titre: 'Il envoie une demande',
      role: 'client',
      action: (c) => {
        c.noteAvant = this.note();
        const date = `${jourDe(ajouterJours(this.horloge.maintenant(), 2))}T10:00`;
        const r = this.prestations.envoyerDemande(
          ID_CLIENT_DEMO,
          { proCompteId: ID_PRO_A, metier: 'electricien', besoin: 'Prises qui chauffent dans le salon', datePrevue: date, commune: 'Lemba', quartier: 'Salongo', repere: 'Près de l\'école primaire' },
          CLE_DEMANDE,
        );
        if (!r.ok) return r.raison;
        c.demandeId = this.prestations.toutes().find((p) => p.cleEnvoi === CLE_DEMANDE)?.id;
        return c.demandeId ? null : 'La demande n\'a pas été créée.';
      },
      route: (c) => `/mes-demandes/${c.demandeId}`,
      texte: () => 'La demande est « Envoyée ». Patrick Mbuyi est notifié. Son numéro reste masqué tant qu\'il n\'a pas accepté.',
    },
    {
      titre: 'Le professionnel A accepte : le CRM réagit',
      role: 'proA',
      action: (c) => {
        const r = this.prestations.changerStatut(c.demandeId!, 'acceptee', 'pro', ID_PRO_A);
        if (!r.ok) return r.raison;
        c.ficheId = this.crm.ficheDeDemande(c.demandeId!)?.id;
        return c.ficheId ? null : 'La fiche client n\'a pas été créée.';
      },
      route: (c) => `/espace-pro/demandes/${c.demandeId}`,
      panneau: 'journal',
      texte: () =>
        'La marketplace publie « demande acceptée ». Le CRM l\'écoute : il crée la fiche client (ou complète celle qui a le même numéro) et ajoute le rendez-vous, sans ressaisie. Le journal, à droite, montre l\'échange.',
    },
    {
      titre: 'Devis, acceptation, facture, encaissement',
      role: 'proA',
      action: (c) => {
        const r = this.crm.enregistrerDevis(
          {
            ficheId: c.ficheId!,
            objet: 'Remplacement de prises et contrôle du circuit',
            devise: 'CDF',
            lignes: [
              { libelle: 'Prise murale encastrée', quantite: 3, prixUnitaire: 8000 },
              { libelle: 'Main-d\'œuvre', quantite: 1, prixUnitaire: 30000 },
            ],
          },
          true,
          CLE_DEVIS,
        );
        if (!r.ok) return r.raison;
        c.devisId = this.crm.devisParCle(CLE_DEVIS)?.id;
        if (!c.devisId) return 'Le devis n\'a pas été enregistré.';
        const reponse = this.documentsClient.repondreDevis(c.devisId, ID_CLIENT_DEMO, true);
        if (reponse) return reponse;
        const f = this.crm.facturerDevis(c.devisId);
        if (!f.ok) return f.raison;
        c.factureId = f.facture.id;
        return this.crm.declarerEncaissement(f.facture.id);
      },
      route: (c) => `/espace-pro/factures/${c.factureId}`,
      panneau: 'journal',
      texte: () =>
        'Le devis, numéroté automatiquement, arrive dans l\'espace du client, qui l\'accepte. Le devis devient une facture sans ressaisie ; elle ne se modifie plus. Le client paie directement : le professionnel déclare l\'encaissement.',
    },
    {
      titre: 'La date passe : réalisée, confirmée, notée',
      role: 'client',
      action: (c) => {
        const p = this.prestations.parId(c.demandeId!);
        if (!p) return 'Demande introuvable.';
        this.horloge.allerA(ajouterHeures(p.datePrevue, 2));
        const r = this.prestations.changerStatut(p.id, 'realisee', 'pro', ID_PRO_A);
        if (!r.ok) return r.raison;
        const conf = this.prestations.changerStatut(p.id, 'confirmee', 'client', ID_CLIENT_DEMO);
        if (!conf.ok) return conf.raison;
        const a = this.avis.publier(p.id, ID_CLIENT_DEMO, 4, 'Bon travail, prises remplacées et circuit vérifié. Arrivé avec une heure de retard.');
        if (!a.ok) return a.raison;
        c.noteApres = this.note();
        return null;
      },
      route: () => '/professionnels/pro-a',
      panneau: null,
      texte: (c) =>
        `L'horloge a avancé au jour du rendez-vous. Le professionnel déclare la prestation réalisée, le client la confirme et laisse un avis (4 sur 5). La note de Patrick Mbuyi passe de ${c.noteAvant ?? '?'} à ${c.noteApres ?? '?'}.`,
    },
    {
      titre: 'Le professionnel B tente d\'ouvrir cette fiche',
      role: 'proB',
      route: (c) => `/espace-pro/clients/${c.ficheId}`,
      texte: () =>
        'Grâce Nsimba ouvre l\'adresse de la fiche client de Patrick Mbuyi : accès refusé. Une fiche client appartient à un seul professionnel ; le même client peut avoir une fiche chez chacun, indépendante.',
    },
    {
      titre: 'Le réseau est coupé pendant une saisie',
      role: 'proA',
      action: (c) => {
        this.reseau.couper();
        const saisie = { nom: 'Atelier Mama Nsona', telephone: '+243 000 000 777', commune: 'Limete' as const, accord: true };
        // Le professionnel appuie deux fois sur « Ajouter le client » : une seule action attend.
        const r1 = this.crm.ajouterClient(saisie, CLE_CLIENT);
        const r2 = this.crm.ajouterClient(saisie, CLE_CLIENT);
        if (!r1.ok || !r2.ok) return 'La saisie a été refusée.';
        c.clientHorsLigne = saisie.nom;
        return null;
      },
      route: () => '/espace-pro/clients',
      texte: (c) =>
        `Le réseau est coupé (voir la barre de démo : « 1 en attente »). Le professionnel a ajouté « ${c.clientHorsLigne ?? ''} » et appuyé deux fois : la saisie est gardée et une seule action attend. À l'étape suivante, le réseau revient et l'action part une seule fois.`,
    },
    {
      titre: 'L\'administrateur valide un dossier et traite un signalement',
      role: 'admin',
      action: () => {
        if (!this.reseau.enLigne()) this.reseau.retablir();
        const d = this.moderation.validerDossier(DOSSIER_A_VALIDER, ID_ADMIN);
        if (d) return d;
        return this.moderation.traiter(SIGNALEMENT_A_TRAITER, 'suspendre', ID_ADMIN, 'Photos copiées depuis le profil d\'un autre professionnel.');
      },
      route: () => '/admin/signalements',
      texte: (c) => {
        const n = this.crm.etat().fiches.filter((f) => f.nom === c.clientHorsLigne).length;
        return `Le réseau est revenu : « ${c.clientHorsLigne ?? ''} » a été créé ${n === 1 ? 'une seule fois' : `${n} fois`}. L'administrateur a validé le dossier de Trésor Mpia (badge vérifié) et suspendu le compte signalé pour photos copiées. Fin de la visite : la page Couverture liste toutes les fonctions.`;
      },
    },
  ];

  private note(): string {
    return this.profils.vue(ID_PRO_A)?.reputation.note?.toLocaleString('fr-FR', { minimumFractionDigits: 1 }) ?? 'sans note';
  }

  readonly etape = computed(() => (this.active() ? this.etapes[this.index()] : null));

  async demarrer(): Promise<void> {
    if (this.active()) return;
    const ok = await this.retours.confirmer({
      titre: 'Démarrer la visite guidée ?',
      message:
        'La visite repart du jeu de démo et fait les vraies actions de l\'application (8 étapes, moins de 5 minutes). Votre état actuel est mis de côté : vous pourrez le retrouver à la fin.',
      confirmer: 'Démarrer',
    });
    if (!ok) return;
    this.sauvegarde = this.store.instantane();
    this.demo.reinitialiser();
    this.faites = new Set();
    this.contexte.set({});
    this.aller(0);
  }

  suivant(): void {
    const i = this.index();
    if (i < 0) return;
    if (i === this.etapes.length - 1) {
      void this.quitter();
      return;
    }
    this.aller(i + 1);
  }

  precedent(): void {
    const i = this.index();
    if (i > 0) this.aller(i - 1);
  }

  private aller(i: number): void {
    const e = this.etapes[i];
    const c = { ...this.contexte() };
    this.demo.changerRole(e.role, false);
    if (e.action && !this.faites.has(i)) {
      const erreur = e.action(c);
      if (erreur) {
        this.retours.afficher(`La visite n'a pas pu faire cette étape : ${erreur}`, 'erreur');
        return;
      }
      this.faites.add(i);
      this.contexte.set(c);
    }
    this.demo.panneau.set(e.panneau ?? null);
    this.index.set(i);
    void this.router.navigateByUrl(e.route(c));
  }

  async quitter(): Promise<void> {
    const sauvegarde = this.sauvegarde;
    this.index.set(-1);
    this.demo.panneau.set(null);
    if (!sauvegarde) return;
    const restaurer = await this.retours.confirmer({
      titre: 'Fin de la visite',
      message: 'Revenir à l\'état d\'avant la visite, ou garder les données de la visite ?',
      confirmer: 'Revenir à l\'état d\'avant',
      annuler: 'Garder la visite',
    });
    this.sauvegarde = null;
    if (restaurer) {
      this.store.restaurer(sauvegarde);
      this.crm.derniereIntegration.set(null);
      void this.router.navigateByUrl('/');
      this.retours.afficher('État d\'avant la visite restauré.');
    }
  }

  /** Utilisé par « Réinitialiser » : la visite s'arrête et l'état mis de côté est abandonné. */
  arreterSansRestaurer(): void {
    this.index.set(-1);
    this.sauvegarde = null;
  }
}
