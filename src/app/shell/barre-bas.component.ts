import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Comptes } from '../socle/comptes.service';
import { Compteur } from '../socle/ui/compteur.component';
import { Deroulant } from '../socle/ui/deroulant.directive';
import { Hauteur } from '../socle/ui/hauteur.directive';
import { Icone } from '../socle/ui/icone.component';
import { Clavier } from './clavier.service';
import { LiensMenu } from './liens-menu.component';
import { BarreDuBas, Menus } from './menus.service';

/**
 * Barre du bas du téléphone : sous 900 px pour le client, sous 1024 px pour le professionnel. « Plus » ouvre tous les autres
 * liens du rôle. Elle disparaît quand le clavier est ouvert et à l'impression.
 */
@Component({
  selector: 'app-barre-bas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Compteur, Deroulant, Hauteur, Icone, LiensMenu],
  template: `
    @if (exemple() ?? menus.bas(); as b) {
      @if (exemple() || !clavier.ouvert()) {
        <nav class="bas" [class.pro]="pro()" [class.exemple]="exemple()" [class.devant]="d.ouvert()" [appHauteur]="exemple() ? '--hauteur-exemple' : '--hauteur-bas'" [attr.aria-label]="exemple() ? 'Exemple de barre du bas' : 'Barre du bas'" [attr.data-test]="exemple() ? 'barre-exemple' : 'barre-bas'">
          @for (l of b.liens; track l.lien) {
            <a class="entree" [routerLink]="l.lien" [class.actif]="menus.actif(l)" [attr.aria-current]="menus.actif(l) ? 'page' : null">
              <span class="dessin"><app-icone [nom]="l.icone" /><app-compteur [n]="l.compteur ?? 0" [suffixe]="l.suffixe ?? 'en attente'" /></span>
              <span class="texte">{{ l.court ?? l.libelle }}</span>
            </a>
          }
          <div class="plus" appDeroulant #d="deroulant">
          <button type="button" class="entree" [class.actif]="d.ouvert() || dansPlus()" (click)="d.basculer()" [attr.aria-expanded]="d.ouvert()" [attr.aria-controls]="exemple() ? 'panneau-exemple' : 'panneau-plus'" data-test="bouton-plus">
            <span class="dessin"><app-icone [nom]="d.ouvert() ? 'fermer' : 'menu'" /><app-compteur [n]="menus.nonLues()" suffixe="notifications non lues" /></span>
            <span class="texte">Plus</span>
          </button>
          @if (d.ouvert()) {
            <div class="voile" (click)="d.fermer()"></div>
            <div [id]="exemple() ? 'panneau-exemple' : 'panneau-plus'" class="panneau" data-test="panneau-plus"><app-liens-menu [groupes]="b.plus" /></div>
          }
          </div>
        </nav>
      }
    }
  `,
  styles: `
    .bas { position: fixed; left: 0; right: 0; bottom: 0; z-index: 30; display: flex; justify-content: center; gap: 2px;
      padding: 0 4px env(safe-area-inset-bottom); background: #fff; border-top: 1px solid var(--bordure); }
    /* Panneau ouvert : devant la visite guidée, qui occupe le bas de l'écran. */
    .bas.devant { z-index: 46; }
    .entree { flex: 1 1 0; min-width: 0; max-width: 120px; height: 63px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px;
      padding: 0; border: 0; border-radius: var(--rayon); background: none; color: var(--gris); font: inherit; text-decoration: none; cursor: pointer; }
    .plus { display: contents; }
    .entree:focus-visible { outline-offset: -3px; }
    .dessin { position: relative; display: flex; align-items: center; justify-content: center; width: 60px; max-width: 100%; height: 28px; border-radius: 14px; transition: background-color .15s; }
    .dessin app-compteur { position: absolute; right: 0; top: -4px; }
    .texte { font-size: .75rem; line-height: 1rem; font-weight: 500; white-space: nowrap; }
    @media (hover: hover) { .entree:hover .dessin { background: var(--gris-clair); } }
    .entree:active .dessin { background: #e3e8e5; }
    .entree.actif { color: var(--vert); }
    .entree.actif .dessin { background: var(--vert-clair); }
    .entree.actif .texte { font-weight: 600; }
    .voile { position: fixed; inset: 0 0 var(--hauteur-bas); background: rgba(22, 33, 28, .45); }
    .panneau { position: absolute; right: 0; bottom: 100%; width: min(100%, 400px); max-height: calc(100vh - var(--hauteur-demo) - var(--hauteur-bas) - 8px);
      max-height: calc(100dvh - var(--hauteur-demo) - var(--hauteur-bas) - 8px); overflow-y: auto; padding: 8px; background: #fff; border-radius: var(--rayon-bloc) var(--rayon-bloc) 0 0; }
    @media (min-width: 900px) { .bas:not(.pro, .exemple) { display: none; } }
    @media (min-width: 1024px) { .bas:not(.exemple) { display: none; } }
    /* Dans la page « Composants » : la même barre, posée dans la page. */
    .bas.exemple { position: relative; z-index: 1; max-width: 400px; border: 1px solid var(--bordure); border-radius: var(--rayon-bloc); }
    .exemple .voile { display: none; }
    .exemple .panneau { border: 1px solid var(--bordure); border-radius: var(--rayon-bloc); }
    @media print { .bas { display: none; } }
  `,
})
export class BarreBas {
  protected readonly menus = inject(Menus);
  protected readonly clavier = inject(Clavier);
  private readonly comptes = inject(Comptes);
  /** Contenu fixe, pour la page « Composants ». */
  readonly exemple = input<BarreDuBas | null>(null);
  protected readonly pro = computed(() => this.comptes.role() === 'pro');
  /** La page affichée se trouve dans « Plus » : l'entrée est marquée, le lien exact l'est dans le panneau. */
  protected readonly dansPlus = computed(() => {
    const b = this.menus.bas();
    return !!b && !b.liens.some((l) => this.menus.actif(l)) && b.plus.some((g) => g.liens.some((l) => this.menus.actif(l)));
  });
}
