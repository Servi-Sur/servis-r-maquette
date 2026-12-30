import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Comptes } from '../socle/comptes.service';
import { Avatar } from '../socle/ui/avatar.component';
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
  imports: [RouterOutlet, RouterLink, Avatar, BarreBas, Deroulant, Icone, LiensMenu],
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
        @if (comptes.courant(); as c) {
          <div class="moi"><app-avatar [nom]="c.nom" [taille]="36" /><span><span class="gras">{{ c.nom }}</span><br /><span class="discret">{{ estAdmin() ? 'Modération' : c.commune }}</span></span></div>
        }
        <nav id="nav-espace" [attr.aria-label]="estAdmin() ? 'Menu administration' : 'Menu Servisûr Pro'">
          <app-liens-menu [groupes]="menus.lateral()" />
        </nav>
      </aside>
      <main id="contenu" tabindex="-1" class="principal"><router-outlet /></main>
    </div>
    <app-barre-bas />
  `,
  styles: `
    .espace { min-height: calc(100vh - var(--hauteur-barre) - var(--hauteur-bas)); }
    .haut { display: flex; justify-content: space-between; align-items: center; min-height: 56px; padding: 0 16px; border-bottom: 1px solid var(--bordure); }
    .marque { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; max-width: 100%; min-height: 44px; text-decoration: none; }
    .marque img { height: 34px; width: auto; display: block; }
    .sous-marque { padding: 1px 8px; border-radius: 6px; background: var(--ocre-clair); color: var(--ocre-texte); font-size: .8125rem; font-weight: 600; }
    .grand-ecran { display: none; }
    .cote { display: none; padding: 8px 12px 16px; border-bottom: 1px solid var(--bordure); background: #fff; }
    .cote.ouvert { display: block; }
    .moi { display: flex; gap: 10px; align-items: center; padding: 8px 12px 12px; font-size: .875rem; line-height: 1.35; }
    .principal { padding: 16px; max-width: 1200px; width: 100%; min-width: 0; }
    .principal:focus { outline: none; }
    @media (min-width: 720px) { .haut { padding: 0 24px; } .principal { padding: 24px; } }
    @media (min-width: 1024px) {
      .espace { display: grid; grid-template-columns: 240px minmax(0, 1fr); }
      .haut { display: none; }
      .cote { display: block; border-bottom: 0; border-right: 1px solid var(--bordure); min-height: 100%; }
      .grand-ecran { display: inline-flex; padding: 4px 8px; }
      .principal { padding: 24px 32px; }
    }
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
