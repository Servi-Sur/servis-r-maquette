import { afterNextRender, DestroyRef, Directive, ElementRef, inject, input } from '@angular/core';

/**
 * Publie la hauteur d'une barre fixe dans une variable CSS de la page (`appHauteur="--hauteur-bas"`).
 * La feuille de style s'en sert pour que la barre ne cache ni la fin d'une page ni un élément atteint au clavier.
 */
@Directive({ selector: '[appHauteur]' })
export class Hauteur {
  readonly appHauteur = input.required<string>();

  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const racine = document.documentElement.style;
    const destruction = inject(DestroyRef);
    afterNextRender(() => {
      if (typeof ResizeObserver === 'undefined') return;
      const nom = this.appHauteur();
      const observateur = new ResizeObserver(() => racine.setProperty(nom, `${element.offsetHeight}px`));
      observateur.observe(element);
      destruction.onDestroy(() => {
        observateur.disconnect();
        racine.removeProperty(nom);
      });
    });
  }
}
