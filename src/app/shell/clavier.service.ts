import { Injectable, signal } from '@angular/core';

const CHAMPS = 'input:not([type=checkbox], [type=radio], [type=button], [type=submit], [type=file]), textarea, [contenteditable=true]';

/**
 * Clavier du téléphone ouvert ou non. Aucun navigateur ne le dit directement : on le déduit d'un champ actif et d'une zone
 * visible nettement plus basse qu'au repos, à largeur égale (une rotation change la largeur).
 */
@Injectable({ providedIn: 'root' })
export class Clavier {
  readonly ouvert = signal(false);
  private largeur = 0;
  private repos = 0;

  constructor() {
    const zone = typeof window === 'undefined' ? null : window.visualViewport;
    if (!zone) return;
    const mesurer = () => {
      const largeur = Math.round(zone.width * zone.scale);
      const hauteur = zone.height * zone.scale;
      if (largeur !== this.largeur) this.repos = 0;
      this.largeur = largeur;
      this.repos = Math.max(this.repos, hauteur);
      this.ouvert.set(!!document.activeElement?.matches(CHAMPS) && this.repos - hauteur > 120);
    };
    mesurer();
    zone.addEventListener('resize', mesurer);
    document.addEventListener('focusin', mesurer);
    document.addEventListener('focusout', () => setTimeout(mesurer));
  }
}
