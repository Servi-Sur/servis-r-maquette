import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { Messagerie } from '../marketplace/services/messagerie.service';
import { Moderation } from '../marketplace/services/moderation.service';
import { Prestations } from '../marketplace/services/prestations.service';
import { Communication } from '../socle/communication.service';
import { Comptes } from '../socle/comptes.service';
import { Avatar } from '../socle/ui/avatar.component';
import { Icone } from '../socle/ui/icone.component';

interface Lien {
  lien: string;
  libelle: string;
  icone: string;
  compteur?: number;
  /** Texte lu par les lecteurs d'écran après le compteur. */
  suffixe?: string;
  exact?: boolean;
}

/** Mise en page de l'espace professionnel et de l'administration : menu latéral sur grand écran. */
@Component({
  selector: 'app-layout-espace',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icone, Avatar],
  template: `
    <a class="lien-evitement" href="#contenu" (click)="allerAuContenu($event)">Aller au contenu</a>
    <div class="espace">
      <header class="haut">
        <a [routerLink]="accueil()" class="marque"><img src="images/logo.svg" alt="Servisûr" width="120" height="36" />
          <span class="sous-marque">{{ estAdmin() ? 'Administration' : 'Pro' }}</span></a>
        <button type="button" class="btn btn-lien menu-mobile" (click)="ouvert.set(!ouvert())" [attr.aria-expanded]="ouvert()" aria-controls="nav-espace">
          <app-icone [nom]="ouvert() ? 'fermer' : 'menu'" /><span>Menu</span>
        </button>
      </header>
      <aside class="cote" [class.ouvert]="ouvert()">
        <a [routerLink]="accueil()" class="marque grand-ecran"><img src="images/logo.svg" alt="Servisûr" width="132" height="40" />
          <span class="sous-marque">{{ estAdmin() ? 'Administration' : 'Pro' }}</span></a>
        @if (comptes.courant(); as c) {
          <div class="moi"><app-avatar [nom]="c.nom" [taille]="36" /><span><span class="gras">{{ c.nom }}</span><br /><span class="petit discret">{{ estAdmin() ? 'Modération' : c.commune }}</span></span></div>
        }
        <nav id="nav-espace" [attr.aria-label]="estAdmin() ? 'Menu administration' : 'Menu Servisûr Pro'">
          <ul class="liste-nue">
            @for (l of liens(); track l.lien) {
              <li><a [routerLink]="l.lien" routerLinkActive="actif" [routerLinkActiveOptions]="{ exact: !!l.exact }">
                <app-icone [nom]="l.icone" />{{ l.libelle }}
                @if (l.compteur) { <span class="compteur">{{ l.compteur }}<span class="visuellement-cache"> {{ l.suffixe ?? 'en attente' }}</span></span> }
              </a></li>
            }
          </ul>
          <ul class="liste-nue secondaire">
            <li><a routerLink="/"><app-icone nom="recherche" />Voir la marketplace</a></li>
            <li><button type="button" (click)="deconnecter()"><app-icone nom="deconnexion" />Se déconnecter</button></li>
          </ul>
        </nav>
      </aside>
      <main id="contenu" tabindex="-1" class="principal"><router-outlet /></main>
    </div>
  `,
  styles: `
    .espace { min-height: calc(100vh - var(--hauteur-barre)); }
    .haut { display: flex; justify-content: space-between; align-items: center; padding: 8px 16px; border-bottom: 1px solid var(--bordure); }
    .marque { display: inline-flex; align-items: center; gap: 8px; text-decoration: none; }
    .marque img { height: 36px; width: auto; display: block; }
    .sous-marque { font-weight: 600; color: var(--ocre-texte); border: 1px solid #efd2a8; background: var(--ocre-clair); padding: 0 8px; border-radius: 6px; font-size: .8125rem; }
    .grand-ecran { display: none; }
    .cote { display: none; padding: 8px 12px 16px; border-bottom: 1px solid var(--bordure); background: var(--gris-clair); }
    .cote.ouvert { display: block; }
    .moi { display: flex; gap: 10px; align-items: center; padding: 8px 4px 12px; }
    nav a, nav button { display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 8px 12px; border-radius: 8px; color: var(--texte);
      text-decoration: none; font: inherit; font-weight: 600; width: 100%; background: none; border: 0; cursor: pointer; text-align: left; }
    nav a:hover, nav button:hover { background: var(--vert-clair); }
    nav a.actif { background: var(--vert); color: #fff; }
    .compteur { margin-left: auto; background: var(--ocre); color: #1b2420; border-radius: 999px; font-size: .75rem; padding: 0 7px; }
    .secondaire { border-top: 1px solid var(--bordure); margin-top: 8px; padding-top: 8px; }
    .principal { padding: 16px; max-width: 1180px; width: 100%; }
    .principal:focus { outline: none; }
    @media (min-width: 1024px) {
      .espace { display: grid; grid-template-columns: 264px 1fr; }
      .haut { display: none; }
      .cote { display: block; border-bottom: 0; border-right: 1px solid var(--bordure); min-height: 100%; }
      .grand-ecran { display: inline-flex; padding: 8px 4px 4px; }
      .principal { padding: 24px 32px; }
    }
  `,
})
export class LayoutEspace {
  protected readonly comptes = inject(Comptes);
  private readonly router = inject(Router);
  private readonly prestations = inject(Prestations);
  private readonly moderation = inject(Moderation);
  private readonly com = inject(Communication);
  private readonly messagerie = inject(Messagerie);
  protected readonly ouvert = signal(false);
  protected readonly estAdmin = computed(() => this.comptes.role() === 'admin');
  protected readonly accueil = computed(() => (this.estAdmin() ? '/admin' : '/espace-pro'));

  protected readonly liens = computed<Lien[]>(() => {
    const id = this.comptes.courant()?.id ?? '';
    const nonLues = id ? this.com.notificationsDe(id)().filter((n) => !n.lue).length : 0;
    if (this.estAdmin()) {
      return [
        { lien: '/admin', libelle: 'Dossiers à vérifier', icone: 'verifie', compteur: this.moderation.dossiersEnAttente().length, exact: true },
        { lien: '/admin/signalements', libelle: 'Signalements', icone: 'drapeau', compteur: this.moderation.signalementsOuverts().length },
        { lien: '/admin/doublons', libelle: 'Doublons', icone: 'utilisateurs', compteur: this.moderation.alertesPhotos().length + this.moderation.tentativesDoublon().length },
      ];
    }
    const attente = this.prestations.duPro(id).filter((p) => p.statut === 'envoyee').length;
    return [
      { lien: '/espace-pro', libelle: 'Tableau de bord', icone: 'maison', exact: true },
      { lien: '/espace-pro/messages', libelle: 'Messages', icone: 'message', compteur: this.messagerie.totalNonLus(id), suffixe: 'non lus' },
      { lien: '/espace-pro/demandes', libelle: 'Demandes reçues', icone: 'enveloppe', compteur: attente },
      { lien: '/espace-pro/planning', libelle: 'Planning', icone: 'calendrier' },
      { lien: '/espace-pro/clients', libelle: 'Fichier clients', icone: 'utilisateurs' },
      { lien: '/espace-pro/devis', libelle: 'Devis et factures', icone: 'document' },
      { lien: '/espace-pro/revenus', libelle: 'Revenus', icone: 'argent' },
      { lien: '/espace-pro/fiche', libelle: 'Ma fiche', icone: 'crayon' },
      { lien: '/espace-pro/verification', libelle: 'Vérification', icone: 'verifie' },
      { lien: '/espace-pro/avis', libelle: 'Mes avis', icone: 'etoile' },
      { lien: '/espace-pro/notifications', libelle: 'Notifications', icone: 'cloche', compteur: nonLues },
      { lien: '/espace-pro/mes-donnees', libelle: 'Mes données', icone: 'utilisateur' },
    ];
  });

  constructor() {
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => this.ouvert.set(false));
  }

  protected deconnecter(): void {
    this.comptes.connecter(null);
    this.router.navigateByUrl('/');
  }

  protected allerAuContenu(e: Event): void {
    e.preventDefault();
    document.getElementById('contenu')?.focus();
  }
}
