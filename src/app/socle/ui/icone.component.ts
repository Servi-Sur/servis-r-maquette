import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Pictogrammes au trait, dessinés à la main (aucune bibliothèque d'icônes). */
const TRACES: Record<string, string> = {
  recherche: 'M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14z M20 20l-4-4',
  droite: 'M9 5l7 7l-7 7',
  gauche: 'M15 5l-7 7l7 7',
  bas: 'M5 9l7 7l7-7',
  haut: 'M5 15l7-7l7 7',
  verifie: 'M12 3l7 3v5c0 5-3.5 8.5-7 10c-3.5-1.5-7-5-7-10V6z M8.5 12l2.5 2.5l4.5-5',
  attention: 'M12 4l9 16H3z M12 10v4 M12 17.5v.5',
  info: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z M12 11v6 M12 7.5v.5',
  horloge: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z M12 7v5l3 2',
  telephone: 'M5 4h4l2 5l-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z',
  message: 'M4 5h16v11H9l-5 4z M8 10h8 M8 13h5',
  etoile: 'M12 3l2.7 5.6l6.1.9l-4.4 4.3l1 6.1L12 17l-5.4 2.9l1-6.1L3.2 9.5l6.1-.9z',
  utilisateur: 'M12 4a4 4 0 1 0 0 8a4 4 0 0 0 0-8z M4 20c1-4 4-6 8-6s7 2 8 6',
  utilisateurs: 'M9 5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 0 0 0-7z M2 20c.8-3.5 3.3-5.5 7-5.5s6.2 2 7 5.5 M16 5.5a3 3 0 0 1 0 6 M18 14.5c2 .7 3.4 2.6 4 5.5',
  calendrier: 'M4 6h16v14H4z M4 10h16 M8 3v5 M16 3v5',
  document: 'M6 3h8l4 4v14H6z M14 3v4h4 M9 12h6 M9 16h6',
  argent: 'M3 7h18v10H3z M12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5z M6 10v4 M18 10v4',
  cloche: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4z M10 20a2 2 0 0 0 4 0',
  menu: 'M4 7h16 M4 12h16 M4 17h16',
  fermer: 'M6 6l12 12 M18 6L6 18',
  plus: 'M12 5v14 M5 12h14',
  poubelle: 'M5 7h14 M10 7V4h4v3 M7 7l1 13h8l1-13',
  telecharger: 'M12 4v11 M7 10l5 5l5-5 M5 20h14',
  imprimer: 'M7 9V4h10v5 M5 9h14v7h-2 M7 16H5 M7 13h10v7H7z',
  partager: 'M18 5a2.5 2.5 0 1 0 0 .1z M6 12a2.5 2.5 0 1 0 0 .1z M18 19a2.5 2.5 0 1 0 0 .1z M8.2 10.9l7.6-4.3 M8.2 13.1l7.6 4.3',
  drapeau: 'M5 21V4 M5 4h11l-2 4l2 4H5',
  maison: 'M4 11l8-7l8 7 M6 9.5V20h12V9.5',
  liste: 'M8 6h12 M8 12h12 M8 18h12 M4 6h.5 M4 12h.5 M4 18h.5',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  croix: 'M7 7l10 10 M17 7L7 17',
  reseau: 'M2 9a15 15 0 0 1 20 0 M5 12.5a10 10 0 0 1 14 0 M8.5 16a5 5 0 0 1 7 0 M12 19.5v.5',
  reseauCoupe: 'M2 9a15 15 0 0 1 6-3.4 M22 9a15 15 0 0 0-9-3.9 M5 12.5a10 10 0 0 1 4-2.3 M19 12.5a10 10 0 0 0-2.3-1.6 M8.5 16a5 5 0 0 1 7 0 M12 19.5v.5 M3 3l18 18',
  journal: 'M5 4h14v16H5z M8 8h8 M8 12h8 M8 16h5',
  enveloppe: 'M3 6h18v12H3z M3 7l9 6l9-6',
  deconnexion: 'M14 4h5v16h-5 M10 8l-4 4l4 4 M6 12h10',
  crayon: 'M4 20l1-5L16 4l4 4L9 19z M14 6l4 4',
  oeil: 'M2 12s4-7 10-7s10 7 10 7s-4 7-10 7S2 12 2 12z M12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6z',
  sablier: 'M7 3h10 M7 21h10 M8 3c0 5 8 5 8 9s-8 4-8 9 M16 3c0 5-8 5-8 9s8 4 8 9',
  bouclier: 'M12 3l7 3v5c0 5-3.5 8.5-7 10c-3.5-1.5-7-5-7-10V6z',
  repli: 'M6 15l6-6l6 6',
  play: 'M8 5l11 7l-11 7z',
  avance: 'M5 5l7 7l-7 7 M13 5l7 7l-7 7',
  remonter: 'M4 12a8 8 0 1 0 3-6.2 M4 4v4h4',
  carte: 'M4 6l5-2l6 2l5-2v14l-5 2l-6-2l-5 2z M9 4v14 M15 6v14',
  photo: 'M4 6h16v13H4z M8 15l3-3l3 3l2-2l3 3 M9 9.5v.5',
  piece: 'M14 3H7v18h10V6z M14 3v3h3 M10 11h4 M10 15h4',
  outil: 'M14 6a4 4 0 0 0 5 5l-9 9l-3-3l9-9a4 4 0 0 0-2-2z',
};

@Component({
  selector: 'app-icone',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg viewBox="0 0 24 24" [attr.width]="taille()" [attr.height]="taille()" aria-hidden="true" focusable="false"
    fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" [class.plein]="plein()">
    <path [attr.d]="trace()" [attr.fill]="plein() ? 'currentColor' : 'none'" />
  </svg>`,
  styles: `:host { display: inline-flex; flex: none; line-height: 0; vertical-align: -.2em; }`,
})
export class Icone {
  readonly nom = input.required<string>();
  readonly taille = input(20);
  readonly plein = input(false);
  protected readonly trace = computed(() => TRACES[this.nom()] ?? TRACES['info']);
}
