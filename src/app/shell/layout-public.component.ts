import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Comptes } from '../socle/comptes.service';
import { Compteur } from '../socle/ui/compteur.component';
import { Deroulant } from '../socle/ui/deroulant.directive';
import { Icone } from '../socle/ui/icone.component';
import { BarreBas } from './barre-bas.component';
import { LiensMenu } from './liens-menu.component';
import { Menus } from './menus.service';

/** Mise en page de la marketplace (visiteur et client), mobile d'abord. */
@Component({
  selector: 'app-layout-public',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, BarreBas, Compteur, Deroulant, Icone, LiensMenu],
  template: `
    <a class="lien-evitement" href="#contenu" (click)="allerAuContenu($event)">Aller au contenu</a>
    <header class="entete">
      <div class="conteneur barre" appDeroulant #menu="deroulant">
        <a routerLink="/" class="marque" aria-label="Servisûr, accueil"><img src="images/logo.svg" alt="Servisûr" width="120" height="36" /></a>
        @if (!menus.bas()) {
          <button type="button" class="btn btn-lien menu-mobile" (click)="menu.basculer()" [attr.aria-expanded]="menu.ouvert()" aria-controls="nav-principale">
            <app-icone [nom]="menu.ouvert() ? 'fermer' : 'menu'" /><span>Menu</span>
          </button>
        }
        <nav id="nav-principale" class="nav" [class.ouverte]="menu.ouvert()" aria-label="Navigation principale">
          @for (l of menus.haut(); track l.lien) {
            <a class="lien" [routerLink]="l.lien" [class.actif]="menus.actif(l)" [attr.aria-current]="menus.actif(l) ? 'page' : null">
              <span>{{ l.libelle }}</span><app-compteur [n]="l.compteur ?? 0" [suffixe]="l.suffixe ?? 'en attente'" />
            </a>
          }
          @if (menus.compte(); as g) {
            <div class="compte" appDeroulant #d="deroulant">
              <button type="button" class="lien" [class.actif]="d.ouvert() || dansCompte()" (click)="d.basculer()" [attr.aria-expanded]="d.ouvert()" aria-controls="menu-compte" data-test="bouton-compte">
                <span>Compte</span><app-compteur [n]="menus.nonLues()" suffixe="notifications non lues" /><app-icone [nom]="d.ouvert() ? 'haut' : 'bas'" [taille]="16" />
              </button>
              @if (d.ouvert()) { <div id="menu-compte" class="panneau" data-test="menu-compte"><app-liens-menu [groupes]="[g]" /></div> }
            </div>
          }
          @if (!comptes.courant()) { <a routerLink="/compte/inscription" class="btn btn-primaire inscription">Créer un compte</a> }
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
    <app-barre-bas />
  `,
  styles: `
    .entete { border-bottom: 1px solid var(--bordure); background: #fff; }
    .barre { display: flex; align-items: center; justify-content: space-between; gap: 0 16px; min-height: 56px; padding-top: 0; padding-bottom: 0; flex-wrap: wrap; }
    /* La hauteur de la barre : le logo ne bouge pas quand le menu ouvert passe à la ligne. */
    .marque { display: inline-flex; align-items: center; min-height: 56px; }
    .marque img { display: block; height: 30px; width: auto; }
    .nav { display: none; width: 100%; flex-direction: column; gap: 2px; padding-bottom: 12px; }
    .nav.ouverte { display: flex; }
    .lien { display: flex; align-items: center; gap: 6px; min-height: var(--h-lien); padding: 4px 10px; border: 0; border-radius: var(--rayon); background: none; color: var(--texte);
      font: inherit; font-size: .875rem; font-weight: 500; text-decoration: none; cursor: pointer; transition: background-color .15s, color .15s; }
    @media (hover: hover) { .lien:hover { background: var(--gris-clair); } }
    .lien:active { background: #e3e8e5; }
    .lien.actif { background: var(--vert-clair); color: var(--vert); font-weight: 600; }
    .compte { position: relative; }
    .panneau { position: absolute; right: 0; top: calc(100% + 6px); z-index: 20; width: 220px; padding: 4px; border: 1px solid var(--bordure); border-radius: var(--rayon-bloc);
      background: #fff; box-shadow: 0 8px 24px rgba(22, 33, 28, .12); }
    .alerte-consentement { background: var(--ocre-clair); padding-top: 8px; padding-bottom: 8px; }
    @media (min-width: 900px) {
      .barre { min-height: 56px; flex-wrap: nowrap; }
      .menu-mobile { display: none; }
      .nav { display: flex; flex-direction: row; align-items: center; gap: 4px; width: auto; flex: 1; padding: 0; }
      .compte, .inscription { margin-left: auto; }
    }
    .pied { border-top: 1px solid var(--bordure); margin-top: 32px; }
    main:focus { outline: none; }
  `,
})
export class LayoutPublic {
  protected readonly comptes = inject(Comptes);
  protected readonly menus = inject(Menus);
  protected readonly dansCompte = computed(() => !!this.menus.compte()?.liens.some((l) => this.menus.actif(l)));

  protected allerAuContenu(e: Event): void {
    e.preventDefault();
    document.getElementById('contenu')?.focus();
  }
}
