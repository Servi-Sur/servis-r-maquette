import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Comptes } from '../socle/comptes.service';
import { Avatar } from '../socle/ui/avatar.component';
import { Compteur } from '../socle/ui/compteur.component';
import { Deroulant } from '../socle/ui/deroulant.directive';
import { Icone } from '../socle/ui/icone.component';
import { BarreBas } from './barre-bas.component';
import { LiensMenu } from './liens-menu.component';
import { Menus } from './menus.service';

/**
 * Mise en page de l'espace professionnel et de l'administration : menu latéral sur grand écran. En dessous, le professionnel
 * a la barre du bas et l'administrateur garde le bouton « Menu ».
 */
@Component({
  selector: 'app-layout-espace',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, Avatar, BarreBas, Compteur, Deroulant, Icone, LiensMenu],
  template: `
    <a class="lien-evitement" href="#contenu" (click)="allerAuContenu($event)">Aller au contenu</a>
    <div class="espace" appDeroulant #d="deroulant">
      <header class="haut">
        <a [routerLink]="accueil()" class="marque"><img src="images/logo.svg" alt="Servisûr" width="120" height="36" />
          <span class="sous-marque">{{ estAdmin() ? 'Administration' : 'Pro' }}</span></a>
        @if (estAdmin()) {
          <button type="button" class="btn btn-lien" (click)="d.basculer()" [attr.aria-expanded]="d.ouvert()" aria-controls="nav-espace">
            <app-icone [nom]="d.ouvert() ? 'fermer' : 'menu'" /><span>Menu</span>
          </button>
        }
      </header>
      <aside class="cote" [class.ouvert]="estAdmin() && d.ouvert()">
        <a [routerLink]="accueil()" class="marque grand-ecran"><img src="images/logo.svg" alt="Servisûr" width="120" height="36" />
          <span class="sous-marque">{{ estAdmin() ? 'Administration' : 'Pro' }}</span></a>
        <nav id="nav-espace" class="rubriques" [attr.aria-label]="estAdmin() ? 'Menu administration' : 'Menu Servisûr Pro'">
          <app-liens-menu [groupes]="menus.rubriques()" />
          <app-liens-menu class="sans-souris" [groupes]="[menus.compteLateral()]" />
        </nav>
        @if (comptes.courant(); as c) {
          <div class="compte" appDeroulant #m="deroulant">
            <button type="button" class="moi" (click)="m.basculer()" [attr.aria-expanded]="m.ouvert()" aria-controls="menu-compte-espace" data-test="bouton-compte-espace">
              <app-avatar [nom]="c.nom" [taille]="30" />
              <span class="qui"><span class="gras">{{ c.nom }}</span><span class="discret lieu">{{ estAdmin() ? 'Modération' : c.commune }}</span></span>
              @if (!estAdmin()) { <app-compteur [n]="menus.nonLues()" suffixe="notifications non lues" /> }
              <app-icone [nom]="m.ouvert() ? 'bas' : 'haut'" [taille]="14" />
            </button>
            @if (m.ouvert()) { <div id="menu-compte-espace" class="panneau" data-test="menu-compte-espace"><app-liens-menu [groupes]="[menus.compteLateral()]" /></div> }
          </div>
        }
      </aside>
      <main id="contenu" tabindex="-1" class="principal"><router-outlet /></main>
    </div>
    <app-barre-bas />
  `,
  styles: `
    .espace { min-height: calc(100vh - var(--hauteur-barre) - var(--hauteur-bas)); }
    .haut { display: flex; justify-content: space-between; align-items: center; min-height: 56px; padding: 0 16px; border-bottom: 1px solid var(--bordure); }
    .marque { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; max-width: 100%; min-height: 44px; text-decoration: none; }
    .marque img { height: 28px; width: auto; display: block; }
    .sous-marque { padding: 0 6px; border-radius: 5px; background: var(--ocre-clair); color: var(--ocre-texte); font-size: .75rem; line-height: 18px; font-weight: 600; }
    .grand-ecran { display: none; }
    .cote { display: none; padding: 8px 12px 16px; border-bottom: 1px solid var(--bordure); background: #fff; }
    .cote.ouvert { display: block; }
    .compte { display: none; position: relative; margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--bordure); }
    .moi { display: flex; gap: 10px; align-items: center; width: 100%; min-height: 44px; padding: 6px 8px; border: 0; border-radius: var(--rayon); background: none; color: var(--texte);
      font: inherit; font-size: .8125rem; line-height: 1.3; text-align: left; cursor: pointer; transition: background-color .15s; }
    .moi:hover, .moi[aria-expanded='true'] { background: var(--gris-clair); }
    .qui { display: flex; flex-direction: column; flex: 1; min-width: 0; }
    .lieu { font-size: .75rem; }
    .panneau { position: absolute; left: 0; right: 0; bottom: calc(100% - 4px); z-index: 20; padding: 4px; border: 1px solid var(--bordure); border-radius: var(--rayon-bloc);
      background: #fff; box-shadow: 0 8px 24px rgba(22, 33, 28, .12); }
    .principal { padding: 16px; max-width: 1200px; width: 100%; min-width: 0; }
    .principal:focus { outline: none; }
    @media (min-width: 720px) { .haut { padding: 0 24px; } .principal { padding: 24px; } }
    @media (min-width: 1024px) {
      .espace { display: grid; grid-template-columns: 232px minmax(0, 1fr); }
      .haut { display: none; }
      .cote { display: flex; flex-direction: column; position: sticky; top: var(--hauteur-demo); height: calc(100vh - var(--hauteur-demo)); padding: 12px 10px 8px;
        border-bottom: 0; border-right: 1px solid var(--bordure); }
      .compte { display: block; }
      .sans-souris { display: none; }
      .rubriques { flex: 1; min-height: 0; margin: 0 -4px; padding: 2px 4px; overflow-y: auto; }
      .grand-ecran { display: inline-flex; flex: none; margin-bottom: 10px; padding: 0 0 0 10px; column-gap: 6px; }
      .principal { padding: 24px 32px; }
    }
    /* Sans le menu, la page imprimée tomberait dans la colonne étroite de la grille. */
    @media print { .espace { display: block; } .principal { max-width: none; padding: 0; } }
  `,
})
export class LayoutEspace {
  protected readonly comptes = inject(Comptes);
  protected readonly menus = inject(Menus);
  protected readonly estAdmin = computed(() => this.comptes.role() === 'admin');
  protected readonly accueil = computed(() => (this.estAdmin() ? '/admin' : '/espace-pro'));

  protected allerAuContenu(e: Event): void {
    e.preventDefault();
    document.getElementById('contenu')?.focus();
  }
}
