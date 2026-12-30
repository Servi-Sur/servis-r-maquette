import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Compteur } from '../socle/ui/compteur.component';
import { Icone } from '../socle/ui/icone.component';
import { GroupeLiens, Menus } from './menus.service';

let numero = 0;

/** Liste verticale de liens, par groupes : menu latéral, menu « Compte » et panneau « Plus ». */
@Component({
  selector: 'app-liens-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Compteur, Icone],
  template: `
    @for (g of groupes(); track $index; let i = $index) {
      @if (g.titre) { <p class="titre" [id]="prefixe + i">{{ g.titre }}</p> }
      <ul class="liste-nue" [attr.aria-labelledby]="g.titre ? prefixe + i : null">
        @for (l of g.liens; track l.lien) {
          <li><a class="lien" [routerLink]="l.lien" [class.actif]="menus.actif(l)" [attr.aria-current]="menus.actif(l) ? 'page' : null">
            <app-icone [nom]="l.icone" /><span>{{ l.libelle }}</span><app-compteur [n]="l.compteur ?? 0" [suffixe]="l.suffixe ?? 'en attente'" />
          </a></li>
        }
        @if (g.deconnexion) {
          <li><button type="button" class="lien" (click)="menus.deconnecter()"><app-icone nom="deconnexion" /><span>Se déconnecter</span></button></li>
        }
      </ul>
    }
  `,
  styles: `
    :host { display: block; }
    .titre { margin: 0; padding: 16px 12px 4px; font-size: .75rem; line-height: 1rem; color: var(--gris); }
    .lien { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 44px; padding: 6px 12px; border: 0; border-radius: var(--rayon);
      background: none; color: var(--texte); font: inherit; font-size: .875rem; font-weight: 500; text-align: left; text-decoration: none; cursor: pointer;
      transition: background-color .15s, color .15s; }
    .lien > span { flex: 1; min-width: 0; }
    .lien:focus-visible { outline-offset: -2px; }
    @media (hover: hover) { .lien:hover { background: var(--gris-clair); } }
    .lien:active { background: #e3e8e5; }
    .lien.actif { background: var(--vert-clair); color: var(--vert); font-weight: 600; }
    @media (min-width: 1024px) and (pointer: fine) { .lien { min-height: 40px; } }
  `,
})
export class LiensMenu {
  protected readonly menus = inject(Menus);
  readonly groupes = input.required<GroupeLiens[]>();
  protected readonly prefixe = `groupe-menu-${++numero}-`;
}
