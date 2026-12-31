import { computed, inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { Messagerie } from '../marketplace/services/messagerie.service';
import { Moderation } from '../marketplace/services/moderation.service';
import { Prestations } from '../marketplace/services/prestations.service';
import { Communication } from '../socle/communication.service';
import { Comptes } from '../socle/comptes.service';

export interface Lien {
  lien: string;
  libelle: string;
  /** Libellé de la barre du bas, quand la place manque. */
  court?: string;
  icone: string;
  compteur?: number;
  /** Texte lu par les lecteurs d'écran après le compteur. */
  suffixe?: string;
  /** Actif sur cette page seulement, pas sur celles qui commencent par la même adresse. */
  exact?: boolean;
  /** Autres adresses qui font partie de la même rubrique. */
  aussi?: string[];
}

export interface GroupeLiens {
  titre?: string;
  liens: Lien[];
  /** Le groupe se termine par « Se déconnecter ». */
  deconnexion?: boolean;
}

export interface BarreDuBas {
  liens: Lien[];
  plus: GroupeLiens[];
}

/** Liens de chaque rôle, écrits une seule fois pour la barre du haut, le menu latéral et la barre du bas. */
@Injectable({ providedIn: 'root' })
export class Menus {
  private readonly comptes = inject(Comptes);
  private readonly com = inject(Communication);
  private readonly messagerie = inject(Messagerie);
  private readonly moderation = inject(Moderation);
  private readonly prestations = inject(Prestations);
  private readonly router = inject(Router);
  private readonly chemin = toSignal(
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map(() => this.router.url.split(/[?#]/)[0])),
    { initialValue: this.router.url.split(/[?#]/)[0] },
  );

  private readonly id = computed(() => this.comptes.courant()?.id ?? '');
  readonly nonLues = computed(() => (this.id() ? this.com.notificationsDe(this.id())().filter((n) => !n.lue).length : 0));
  private readonly messagesNonLus = computed(() => this.messagerie.totalNonLus(this.id()));

  private readonly rechercher: Lien = { lien: '/', libelle: 'Rechercher', icone: 'recherche', exact: true, aussi: ['/recherche', '/professionnels'] };

  /** Client, barre du haut : quatre liens, puis le menu « Compte ». */
  private readonly client = computed<Lien[]>(() => [
    this.rechercher,
    { lien: '/messages', libelle: 'Messages', icone: 'message', compteur: this.messagesNonLus(), suffixe: 'non lus' },
    { lien: '/mes-demandes', libelle: 'Mes demandes', court: 'Demandes', icone: 'liste' },
    { lien: '/mes-documents', libelle: 'Devis et factures', icone: 'document' },
  ]);
  private readonly compteClient = computed<Lien[]>(() => [
    { lien: '/notifications', libelle: 'Notifications', icone: 'cloche', compteur: this.nonLues(), suffixe: 'non lues' },
    { lien: '/compte/mes-donnees', libelle: 'Mes données', icone: 'utilisateur' },
  ]);

  private readonly pro = computed<GroupeLiens[]>(() => [
    {
      liens: [
        { lien: '/espace-pro', libelle: 'Tableau de bord', court: 'Accueil', icone: 'maison', exact: true },
        { lien: '/espace-pro/messages', libelle: 'Messages', icone: 'message', compteur: this.messagesNonLus(), suffixe: 'non lus' },
        { lien: '/espace-pro/demandes', libelle: 'Demandes reçues', court: 'Demandes', icone: 'enveloppe', compteur: this.prestations.duPro(this.id()).filter((p) => p.statut === 'envoyee').length },
        { lien: '/espace-pro/planning', libelle: 'Planning', icone: 'calendrier' },
      ],
    },
    {
      titre: 'Gestion',
      liens: [
        { lien: '/espace-pro/clients', libelle: 'Fichier clients', icone: 'utilisateurs' },
        { lien: '/espace-pro/devis', libelle: 'Devis et factures', icone: 'document', aussi: ['/espace-pro/factures', '/espace-pro/documents', '/espace-pro/partage'] },
        { lien: '/espace-pro/revenus', libelle: 'Revenus', icone: 'argent' },
      ],
    },
    {
      titre: 'Ma présence',
      liens: [
        { lien: '/espace-pro/fiche', libelle: 'Ma fiche', icone: 'crayon' },
        { lien: '/espace-pro/verification', libelle: 'Vérification', icone: 'verifie' },
        { lien: '/espace-pro/avis', libelle: 'Mes avis', icone: 'etoile' },
      ],
    },
    {
      titre: 'Compte',
      liens: [
        { lien: '/espace-pro/notifications', libelle: 'Notifications', icone: 'cloche', compteur: this.nonLues(), suffixe: 'non lues' },
        { lien: '/espace-pro/mes-donnees', libelle: 'Mes données', icone: 'utilisateur' },
        { ...this.rechercher, libelle: 'Voir la marketplace' },
      ],
      deconnexion: true,
    },
  ]);

  private readonly admin = computed<GroupeLiens[]>(() => [
    {
      liens: [
        { lien: '/admin', libelle: 'Dossiers à vérifier', icone: 'verifie', compteur: this.moderation.dossiersEnAttente().length, exact: true, aussi: ['/admin/dossiers'] },
        { lien: '/admin/signalements', libelle: 'Signalements', icone: 'drapeau', compteur: this.moderation.signalementsOuverts().length, aussi: ['/admin/conversations'] },
        { lien: '/admin/doublons', libelle: 'Doublons', icone: 'utilisateurs', compteur: this.moderation.alertesPhotos().length + this.moderation.tentativesDoublon().length },
      ],
    },
    { titre: 'Compte', liens: [{ ...this.rechercher, libelle: 'Voir la marketplace' }], deconnexion: true },
  ]);

  /** Barre du haut de la marketplace. */
  readonly haut = computed<Lien[]>(() => {
    switch (this.comptes.role()) {
      case 'client': return this.client();
      case 'pro': return [this.rechercher, { lien: '/espace-pro', libelle: 'Mon espace pro', icone: 'maison' }];
      case 'admin': return [this.rechercher, { lien: '/admin', libelle: 'Administration', icone: 'bouclier' }];
      default: return [this.rechercher, { lien: '/compte/connexion', libelle: 'Se connecter', icone: 'utilisateur' }];
    }
  });
  /** Menu « Compte » du client. */
  readonly compte = computed<GroupeLiens | null>(() => (this.comptes.role() === 'client' ? { liens: this.compteClient(), deconnexion: true } : null));
  /** Menu latéral du professionnel et de l'administrateur. */
  readonly lateral = computed<GroupeLiens[]>(() => (this.comptes.role() === 'admin' ? this.admin() : this.pro()));

  /** Menu latéral sur ordinateur : les rubriques, sans le groupe « Compte ». */
  readonly rubriques = computed<GroupeLiens[]>(() => this.lateral().slice(0, -1));
  /** Groupe « Compte », ouvert depuis le nom en bas du menu latéral. */
  readonly compteLateral = computed<GroupeLiens>(() => ({ ...this.lateral().at(-1)!, titre: undefined }));

  /** Barre du bas : les rubriques principales, et tous les autres liens du rôle dans « Plus ». */
  readonly bas = computed<BarreDuBas | null>(() => {
    const role = this.comptes.role();
    if (role === 'client') {
      const [rechercher, messages, demandes, ...autres] = this.client();
      return { liens: [rechercher, messages, demandes], plus: [{ liens: [...autres, ...this.compteClient()], deconnexion: true }] };
    }
    if (role === 'pro') {
      const [principaux, ...groupes] = this.pro();
      return { liens: principaux.liens, plus: groupes };
    }
    return null;
  });

  actif(l: Lien): boolean {
    const c = this.chemin() || '/';
    const dans = (base: string) => c === base || c.startsWith(base + '/');
    return (l.exact ? c === l.lien : dans(l.lien)) || !!l.aussi?.some(dans);
  }

  deconnecter(): void {
    this.comptes.connecter(null);
    void this.router.navigateByUrl('/');
  }
}
