import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Crm } from '../../crm/services/crm.service';
import { AvisService } from '../../marketplace/services/avis.service';
import { Moderation } from '../../marketplace/services/moderation.service';
import { Prestations } from '../../marketplace/services/prestations.service';
import { Horloge } from '../../socle/horloge.service';
import { Reseau } from '../../socle/reseau.service';
import { Store } from '../../socle/store';
import { ajouterHeures, ajouterJours, jourDe } from '../../socle/temps';
import { Retours } from '../../socle/ui/retours.service';
import { Demo, RoleDemo } from '../demo.service';
import { ID_CLIENT_DEMO, ID_PRO_A } from '../donnees/personnes';

interface Contexte {
  demandeId?: string;
  ficheId?: string;
  devisId?: string;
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

  readonly index = signal(-1);
  readonly active = computed(() => this.index() >= 0);
  readonly contexte = signal<Contexte>({});
  private faites = new Set<number>();
  private sauvegarde: string | null = null;

  readonly etapes: EtapeVisite[] = [
    {
      titre: 'Le client cherche un électricien',
      role: 'client',
      route: () => '/recherche?metier=electricien&commune=Lemba',
      texte: () =>
        'Mireille Kabongo habite Lemba. Les professionnels de sa commune viennent en premier, puis ceux des communes voisines, comme Limete. La note et le nombre d\'avis sont calculés à partir des avis publiés.',
    },
    {
      titre: 'La fiche de Patrick Mbuyi',
      role: 'client',
      route: () => '/professionnels/pro-a',
      texte: () =>
        'Badge « vérifié » : le dossier a été validé par l\'administrateur. Les avis ne viennent que de prestations confirmées par le client. Le numéro de téléphone reste masqué tant qu\'aucune demande n\'est acceptée.',
    },
    {
      titre: 'Le client envoie une demande',
      role: 'client',
      action: (c) => {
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
      texte: () =>
        'La demande est envoyée : son statut est « Envoyée ». Patrick Mbuyi reçoit une notification. Le client peut encore l\'annuler.',
    },
    {
      titre: 'Le professionnel accepte : le CRM réagit',
      role: 'proA',
      action: (c) => {
        const r = this.prestations.changerStatut(c.demandeId!, 'acceptee', 'pro', ID_PRO_A);
        if (!r.ok) return r.raison;
        c.ficheId = this.crm.ficheDeDemande(c.demandeId!)?.id;
        return null;
      },
      route: (c) => `/espace-pro/demandes/${c.demandeId}`,
      panneau: 'journal',
      texte: () =>
        'La marketplace publie « demande acceptée ». Le CRM l\'écoute : il crée ou complète la fiche client et ajoute le rendez-vous au planning, sans ressaisie. Le journal montre l\'échange.',
    },
    {
      titre: 'Un devis, même sans réseau',
      role: 'proA',
      action: (c) => {
        if (!c.ficheId) return 'Fiche client introuvable.';
        this.reseau.couper();
        const r = this.crm.enregistrerDevis(
          {
            ficheId: c.ficheId,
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
        if (!r.ok) {
          this.reseau.retablir();
          return r.raison;
        }
        this.reseau.retablir();
        c.devisId = this.crm.devisParCle(CLE_DEVIS)?.id;
        return c.devisId ? null : 'Le devis n\'a pas été enregistré.';
      },
      route: (c) => `/espace-pro/devis/${c.devisId}`,
      panneau: 'journal',
      texte: () =>
        'Le réseau a été coupé pendant la saisie : le devis a été gardé et mis en file d\'attente, puis envoyé une seule fois au retour du réseau. Numéro attribué automatiquement, client prévenu.',
    },
    {
      titre: 'Le jour du rendez-vous',
      role: 'proA',
      action: (c) => {
        const p = this.prestations.parId(c.demandeId!);
        if (!p) return 'Demande introuvable.';
        this.horloge.allerA(ajouterHeures(p.datePrevue, 2));
        const r = this.prestations.changerStatut(p.id, 'realisee', 'pro', ID_PRO_A);
        return r.ok ? null : r.raison;
      },
      route: (c) => `/espace-pro/demandes/${c.demandeId}`,
      panneau: 'envoi',
      texte: () =>
        'L\'horloge simulée a avancé au jour du rendez-vous. La veille, un rappel WhatsApp est parti (boîte d\'envoi). Le professionnel déclare la prestation réalisée : seul le client peut maintenant la confirmer.',
    },
    {
      titre: 'Le client confirme et donne son avis',
      role: 'client',
      action: (c) => {
        const r = this.prestations.changerStatut(c.demandeId!, 'confirmee', 'client', ID_CLIENT_DEMO);
        if (!r.ok) return r.raison;
        const a = this.avis.publier(c.demandeId!, ID_CLIENT_DEMO, 5, 'Travail propre, prises remplacées et circuit vérifié. Ponctuel.');
        return a.ok ? null : a.raison;
      },
      route: () => '/professionnels/pro-a',
      panneau: null,
      texte: () =>
        'La prestation est confirmée et l\'avis publié. Un seul avis par prestation confirmée. La note de Patrick Mbuyi est recalculée aussitôt.',
    },
    {
      titre: 'L\'administrateur vérifie',
      role: 'admin',
      route: () => '/admin',
      texte: () => {
        const n = this.moderation.dossiersEnAttente().length;
        return `${n} dossier${n > 1 ? 's' : ''} à vérifier, avec le délai de 48 heures ouvrées, et les signalements à traiter sous 72 heures. Fin de la visite : la page Couverture liste toutes les fonctions.`;
      },
    },
  ];

  readonly etape = computed(() => (this.active() ? this.etapes[this.index()] : null));

  async demarrer(): Promise<void> {
    if (this.active()) return;
    const ok = await this.retours.confirmer({
      titre: 'Démarrer la visite guidée ?',
      message:
        'La visite repart du jeu de démo et fait de vraies actions (8 étapes, moins de 5 minutes). Votre état actuel est mis de côté : vous pourrez le retrouver à la fin.',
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
