import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Hauteur } from '../../socle/ui/hauteur.directive';
import { Icone } from '../../socle/ui/icone.component';
import { Visite } from './visite.service';

/** Panneau de la visite guidée, en bas de l'écran. */
@Component({
  selector: 'app-visite',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Hauteur, Icone],
  template: `
    @if (visite.etape(); as e) {
      <section class="visite" appHauteur="--hauteur-visite" aria-labelledby="titre-visite" data-test="visite">
        <div class="tete">
          <p class="num">Visite guidée · étape {{ visite.index() + 1 }} sur {{ visite.etapes.length }}</p>
          <button type="button" class="b petit" (click)="reduit.set(!reduit())" [attr.aria-expanded]="!reduit()">
            <app-icone [nom]="reduit() ? 'haut' : 'bas'" [taille]="16" /><span class="visuellement-cache">{{ reduit() ? 'Afficher le texte' : 'Réduire' }}</span>
          </button>
        </div>
        <h2 id="titre-visite">{{ e.titre }}</h2>
        @if (!reduit()) { <p class="texte" aria-live="polite">{{ e.texte(visite.contexte()) }}</p> }
        <div class="actions">
          <button type="button" class="b" (click)="visite.precedent()" [disabled]="visite.index() === 0">Précédent</button>
          <button type="button" class="b principal" (click)="visite.suivant()" data-test="visite-suivant">
            {{ visite.index() === visite.etapes.length - 1 ? 'Terminer' : 'Suivant' }}
          </button>
          <button type="button" class="b" (click)="visite.quitter()" data-test="visite-quitter">Quitter</button>
        </div>
      </section>
    }
  `,
  styles: `
    .visite { position: fixed; left: 8px; right: 8px; bottom: calc(8px + var(--hauteur-bas)); z-index: 44; max-width: 560px; margin-left: auto;
      background: #fff; color: var(--texte); border: 2px solid var(--demo); border-top: 6px solid var(--ocre); border-radius: 10px;
      padding: 10px 14px; box-shadow: 0 6px 24px rgba(0,0,0,.25); }
    .tete { display: flex; justify-content: space-between; align-items: center; }
    .num { margin: 0; font-size: .8rem; font-weight: 700; color: var(--gris); }
    h2 { margin: 2px 0 4px; font-size: 1.05rem; font-weight: 700; }
    .texte { margin: 0 0 8px; font-size: .92rem; line-height: 1.4; }
    .actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .b { min-height: 44px; min-width: 44px; padding: 6px 14px; border-radius: 8px; border: 1px solid var(--demo); background: #fff; color: var(--demo); font: inherit; font-weight: 700; cursor: pointer; }
    .b.principal { background: var(--demo); color: #fff; }
    .b.petit { padding: 4px; border-color: transparent; }
    .b[disabled] { opacity: .45; cursor: not-allowed; }
    .b:focus-visible { outline: 3px solid var(--ocre); outline-offset: 1px; }
  `,
})
export class VisitePanneau {
  protected readonly visite = inject(Visite);
  protected readonly reduit = signal(false);
}
