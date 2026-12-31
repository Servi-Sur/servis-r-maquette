import { Directive, ElementRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

/**
 * Bouton qui ouvre un panneau de liens (« Compte », « Plus »). À poser sur l'élément qui contient les deux.
 * Le panneau se ferme avec Échap, qui rend la position au bouton, en cliquant ailleurs, en sortant au clavier
 * ou en changeant de page.
 */
@Directive({
  selector: '[appDeroulant]',
  exportAs: 'deroulant',
  host: {
    '(click)': 'clicLien($event)',
    '(document:click)': 'clicAilleurs($event)',
    '(document:keydown.escape)': 'echap()',
    '(focusout)': 'sortie($event)',
  },
})
export class Deroulant {
  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  readonly ouvert = signal(false);

  constructor() {
    inject(Router)
      .events.pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => this.fermer());
  }

  basculer(): void {
    this.ouvert.update((v) => !v);
  }

  fermer(): void {
    this.ouvert.set(false);
  }

  /** Un lien vers la page déjà affichée ne déclenche pas de navigation : on ferme quand même. */
  protected clicLien(e: Event): void {
    if ((e.target as Element).closest('a')) this.fermer();
  }

  protected clicAilleurs(e: Event): void {
    if (this.ouvert() && !e.composedPath().includes(this.hote)) this.fermer();
  }

  protected echap(): void {
    if (!this.ouvert()) return;
    this.fermer();
    this.hote.querySelector<HTMLElement>('button[aria-expanded]')?.focus();
  }

  protected sortie(e: FocusEvent): void {
    // Sans destination, le clic a touché une zone neutre : « clicAilleurs » décide.
    if (e.relatedTarget && !this.hote.contains(e.relatedTarget as Node)) this.fermer();
  }
}
