import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { Communication } from '../socle/communication.service';
import { Messagerie } from '../marketplace/services/messagerie.service';
import { Comptes } from '../socle/comptes.service';
import { Icone } from '../socle/ui/icone.component';

/** Mise en page de la marketplace (visiteur et client), mobile d'abord. */
@Component({
  selector: 'app-layout-public',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icone],
  template: `
    <a class="lien-evitement" href="#contenu" (click)="allerAuContenu($event)">Aller au contenu</a>
    <header class="entete">
      <div class="conteneur barre">
        <a routerLink="/" class="marque" aria-label="Servisûr, accueil"><img src="images/logo.svg" alt="Servisûr" width="128" height="38" /></a>
        <button type="button" class="btn btn-lien menu-mobile" (click)="ouvert.set(!ouvert())" [attr.aria-expanded]="ouvert()" aria-controls="nav-principale">
          <app-icone [nom]="ouvert() ? 'fermer' : 'menu'" /><span>Menu</span>
          @if (nonLues() + messagesNonLus() > 0) { <span class="compteur" aria-label="messages et notifications non lus">{{ nonLues() + messagesNonLus() }}</span> }
        </button>
        <nav id="nav-principale" class="nav" [class.ouverte]="ouvert()" aria-label="Navigation principale">
          <a routerLink="/" routerLinkActive="actif" [routerLinkActiveOptions]="{ exact: true }"><app-icone nom="recherche" />Rechercher</a>
          @switch (role()) {
            @case ('client') {
              <a routerLink="/messages" routerLinkActive="actif" data-test="menu-messages"><app-icone nom="message" />Messages
                @if (messagesNonLus() > 0) { <span class="compteur" data-test="compteur-messages">{{ messagesNonLus() }}<span class="visuellement-cache"> non lus</span></span> }</a>
              <a routerLink="/mes-demandes" routerLinkActive="actif"><app-icone nom="liste" />Mes demandes</a>
              <a routerLink="/mes-documents" routerLinkActive="actif"><app-icone nom="document" />Devis et factures</a>
              <a routerLink="/notifications" routerLinkActive="actif"><app-icone nom="cloche" />Notifications
                @if (nonLues() > 0) { <span class="compteur">{{ nonLues() }}<span class="visuellement-cache"> non lues</span></span> }</a>
              <a routerLink="/compte/mes-donnees" routerLinkActive="actif"><app-icone nom="utilisateur" />Mes données</a>
              <button type="button" class="lien-nav" (click)="deconnecter()"><app-icone nom="deconnexion" />Se déconnecter</button>
            }
            @case ('pro') { <a routerLink="/espace-pro"><app-icone nom="maison" />Mon espace pro</a> }
            @case ('admin') { <a routerLink="/admin"><app-icone nom="bouclier" />Administration</a> }
            @default {
              <a routerLink="/compte/connexion" routerLinkActive="actif"><app-icone nom="utilisateur" />Se connecter</a>
              <a routerLink="/compte/inscription" routerLinkActive="actif" class="inscription">Créer un compte</a>
            }
          }
        </nav>
      </div>
      @if (comptes.courant(); as c) {
        @if (!c.consentement.donne) {
          <p class="conteneur alerte-consentement petit" role="status">Votre consentement est retiré : votre compte est en pause. <a routerLink="/compte/mes-donnees">Le rétablir</a></p>
        }
      }
    </header>
    <main id="contenu" tabindex="-1"><router-outlet /></main>
    <footer class="pied conteneur petit discret">
      <p>Servisûr, projet annuel ESGI, Mastère 2 Architecture des logiciels. Maquette avec des données fictives.</p>
    </footer>
  `,
  styles: `
    .entete { border-bottom: 1px solid var(--bordure); background: #fff; }
    .barre { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-top: 8px; padding-bottom: 8px; flex-wrap: wrap; }
    .marque img { display: block; height: 38px; width: auto; }
    .menu-mobile { display: inline-flex; }
    .nav { display: none; width: 100%; flex-direction: column; gap: 2px; padding-bottom: 8px; }
    .nav.ouverte { display: flex; }
    .nav a, .lien-nav { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 8px 12px; border-radius: 8px; color: var(--texte);
      text-decoration: none; font-weight: 600; background: none; border: 0; font: inherit; font-weight: 600; cursor: pointer; text-align: left; }
    .nav a:hover, .lien-nav:hover { background: var(--vert-clair); }
    .nav a.actif { color: var(--vert); background: var(--vert-clair); }
    .inscription { border: 1px solid var(--vert) !important; color: var(--vert) !important; }
    .compteur { background: var(--ocre); color: #1b2420; border-radius: 999px; font-size: .75rem; padding: 0 7px; font-weight: 600; }
    .alerte-consentement { background: var(--ocre-clair); padding: 8px 16px; margin: 0 auto; }
    @media (min-width: 900px) {
      .menu-mobile { display: none; }
      .nav { display: flex; flex-direction: row; width: auto; padding: 0; flex-wrap: wrap; }
    }
    .pied { border-top: 1px solid var(--bordure); margin-top: 32px; }
    main:focus { outline: none; }
  `,
})
export class LayoutPublic {
  protected readonly comptes = inject(Comptes);
  private readonly com = inject(Communication);
  private readonly router = inject(Router);
  private readonly messagerie = inject(Messagerie);
  protected readonly ouvert = signal(false);
  protected readonly messagesNonLus = computed(() => this.messagerie.totalNonLus(this.comptes.courant()?.id));
  protected readonly role = this.comptes.role;
  protected readonly nonLues = computed(() => {
    const id = this.comptes.courant()?.id;
    return id ? this.com.notificationsDe(id)().filter((n) => !n.lue).length : 0;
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
