import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Nombre d'éléments qui attendent une action. Rien à zéro, « 99+ » au-delà de 99. */
@Component({
  selector: 'app-compteur',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (n() > 0) { <span class="compteur">{{ texte() }}<span class="visuellement-cache"> {{ suffixe() }}</span></span> }`,
  styles: `:host { display: inline-flex; flex: none; }
    :host(:empty) { display: none; }
    .compteur { min-width: 18px; padding: 0 5px; border-radius: 9px; background: var(--compteur); color: var(--texte);
      font-size: .75rem; font-weight: 600; line-height: 18px; text-align: center; }`,
})
export class Compteur {
  readonly n = input.required<number>();
  /** Texte lu par les lecteurs d'écran après le nombre. */
  readonly suffixe = input('en attente');
  protected readonly texte = computed(() => (this.n() > 99 ? '99+' : String(this.n())));
}
