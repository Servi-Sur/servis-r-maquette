import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { COMMUNES, Commune } from '../referentiel/communes';
import { PLAN_COMMUNES } from '../referentiel/plan';

export interface MarqueurPlan {
  id: string;
  commune: Commune;
  libelle: string;
  verifie: boolean;
  lien: string;
}

/**
 * Plan schématique des 24 communes (FA6), dessiné en SVG local : aucune tuile, aucun service externe.
 * Les marqueurs se distinguent par leur forme (rond : vérifié, losange : non vérifié), pas seulement par la couleur.
 */
@Component({
  selector: 'app-plan-kinshasa',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure class="plan">
      <svg class="carte" viewBox="0 0 100 60" role="group" [attr.aria-label]="titre()">
        <rect x="0" y="0" width="100" height="60" class="fond" />
        <path d="M0 5 C 12 1, 26 1, 38 4 S 62 3, 76 4 S 92 3, 100 1" class="fleuve" />
        <text x="58" y="2.6" class="nom-fleuve">Fleuve Congo</text>
        @for (c of communes; track c) {
          @let p = plan[c];
          <g [class.centre]="c === centre()">
            <circle [attr.cx]="p.x" [attr.cy]="p.y" [attr.r]="c === centre() ? 2.4 : 0.9" class="commune" />
            <text [attr.x]="p.x" [attr.y]="p.y + (c === centre() ? 5 : 3.2)" class="nom-commune">{{ c }}</text>
          </g>
        }
        @for (m of positions(); track m.id) {
          <g class="marqueur" [class.non-verifie]="!m.verifie" tabindex="0" role="link"
            [attr.aria-label]="m.libelle + (m.verifie ? ', vérifié' : ', non vérifié') + ', ' + m.commune"
            (click)="ouvrir(m.lien)" (keydown.enter)="ouvrir(m.lien)">
            <circle [attr.cx]="m.x" [attr.cy]="m.y" r="2.8" class="anneau" />
            <title>{{ m.libelle }} ({{ m.verifie ? 'vérifié' : 'non vérifié' }})</title>
            @if (m.verifie) {
              <circle [attr.cx]="m.x" [attr.cy]="m.y" r="1.5" />
            } @else {
              <rect [attr.x]="m.x - 1.2" [attr.y]="m.y - 1.2" width="2.4" height="2.4" [attr.transform]="'rotate(45 ' + m.x + ' ' + m.y + ')'" />
            }
          </g>
        }
        @if (point(); as pt) {
          <g class="gps" role="img" [attr.aria-label]="pt.libelle">
            <circle [attr.cx]="pt.x" [attr.cy]="pt.y" r="3" class="halo" />
            <circle [attr.cx]="pt.x" [attr.cy]="pt.y" r="1" />
          </g>
        }
      </svg>
      <figcaption>
        @if (marqueurs().length) {
          <span class="legende"><svg viewBox="0 0 4 4" width="12" height="12" aria-hidden="true"><circle cx="2" cy="2" r="1.6" class="l-verifie" /></svg> vérifié</span>
          <span class="legende"><svg viewBox="0 0 4 4" width="12" height="12" aria-hidden="true"><rect x="0.9" y="0.9" width="2.2" height="2.2" transform="rotate(45 2 2)" class="l-non" /></svg> non vérifié</span>
        }
        <span>Plan schématique, positions approximatives. Maquette : aucune carte en ligne n'est chargée.</span>
      </figcaption>
    </figure>
  `,
  styles: `
    .plan { margin: 0; }
    .carte { width: 100%; height: auto; display: block; border: 1px solid var(--bordure); border-radius: var(--rayon); background: #fff; }
    .fond { fill: var(--vert-clair); }
    .fleuve { fill: none; stroke: #8fb8d8; stroke-width: 2.2; stroke-linecap: round; }
    .nom-fleuve { font-size: 1.8px; fill: #3d6f94; font-style: italic; }
    .commune { fill: #9aa5a0; }
    .nom-commune { font-size: 1.9px; fill: var(--gris); text-anchor: middle; }
    .centre .commune { fill: var(--ocre); fill-opacity: .35; stroke: var(--ocre); stroke-width: .4; }
    .centre .nom-commune { fill: var(--texte); font-weight: 700; font-size: 2.3px; }
    .marqueur { cursor: pointer; outline: none; }
    .marqueur circle, .marqueur rect { fill: var(--vert); stroke: #fff; stroke-width: .5; }
    .marqueur.non-verifie rect { fill: #fff; stroke: var(--ocre-texte); stroke-width: .6; }
    .marqueur:hover circle, .marqueur:hover rect { stroke: var(--texte); stroke-width: .8; }
    .marqueur .anneau { display: none; }
    .marqueur:focus-visible .anneau { display: inline; fill: none; stroke: var(--vert); stroke-width: 2px; vector-effect: non-scaling-stroke; }
    .gps circle { fill: #1f6fb2; } .gps .halo { fill: #1f6fb2; fill-opacity: .2; }
    figcaption { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: .8125rem; color: var(--gris); margin-top: 6px; align-items: center; }
    .legende { display: inline-flex; gap: 4px; align-items: center; }
    .l-verifie { fill: var(--vert); } .l-non { fill: #fff; stroke: var(--ocre-texte); stroke-width: .5; }
  `,
})
export class PlanKinshasa {
  private readonly router = inject(Router);
  readonly centre = input<Commune | null>(null);
  readonly marqueurs = input<MarqueurPlan[]>([]);
  readonly point = input<{ x: number; y: number; libelle: string } | null>(null);
  readonly titre = input('Plan schématique des communes de Kinshasa');

  protected readonly communes = COMMUNES;
  protected readonly plan = PLAN_COMMUNES;

  /** Les professionnels d'une même commune sont rangés au-dessus et à droite de son point, sans cacher son nom. */
  protected readonly positions = computed(() => {
    const parCommune = new Map<Commune, number>();
    return this.marqueurs().map((m) => {
      const i = parCommune.get(m.commune) ?? 0;
      parCommune.set(m.commune, i + 1);
      const p = PLAN_COMMUNES[m.commune];
      return { ...m, x: p.x + 2.6 + (i % 3) * 3.2, y: p.y - 1.6 - Math.floor(i / 3) * 3.2 };
    });
  });

  protected ouvrir(lien: string): void {
    void this.router.navigateByUrl(lien);
  }
}
