import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { libelleMetier, Metier, METIERS } from '../modeles';

/**
 * Illustrations de réalisations (aucune photo réelle). Un identifiant de photo
 * a la forme « metier~numéro~origine » ; le même identifiant donne toujours la même image,
 * ce qui permet de détecter les photos réutilisées sur un autre profil (FA11).
 */
const FONDS = ['#edf4f0', '#fbf0e1', '#e8f0f8', '#f3ede6', '#eef0e4', '#f1eaf3'];
const ENCRES = ['#1d5b47', '#8a4f08', '#1f4e79', '#5a4632', '#3f5a2a', '#6a3d7a'];

const MOTIFS: Record<Metier, string> = {
  electricien:
    '<rect x="52" y="24" width="56" height="72" rx="4" fill="#fff" stroke="E" stroke-width="3"/><rect x="60" y="34" width="10" height="20" rx="2" fill="E"/><rect x="75" y="34" width="10" height="20" rx="2" fill="E" opacity=".6"/><rect x="90" y="34" width="10" height="20" rx="2" fill="E"/><path d="M80 62l-8 14h8l-4 12l12-16h-8l4-10z" fill="A"/>',
  plombier:
    '<path d="M30 40h50v14H44v40H30z" fill="E"/><rect x="78" y="34" width="10" height="26" rx="2" fill="E"/><path d="M88 42h28a6 6 0 0 1 6 6v8h-12v-4H88z" fill="E" opacity=".8"/><path d="M116 66c0 6-4 10-4 14a4 4 0 0 0 8 0c0-4-4-8-4-14z" fill="A"/>',
  mecanicien:
    '<circle cx="80" cy="62" r="30" fill="none" stroke="E" stroke-width="10"/><circle cx="80" cy="62" r="10" fill="E"/><path d="M80 32v-6M80 98v-6M50 62h-6M116 62h-6" stroke="E" stroke-width="6"/><path d="M104 30l18-10l6 10l-18 10z" fill="A"/>',
  menuisier:
    '<rect x="44" y="52" width="72" height="10" rx="2" fill="E"/><rect x="50" y="62" width="8" height="34" fill="E"/><rect x="102" y="62" width="8" height="34" fill="E"/><rect x="50" y="22" width="8" height="30" fill="E" opacity=".7"/><rect x="50" y="22" width="40" height="8" fill="E" opacity=".7"/><path d="M96 26l26-6l2 8l-26 6z" fill="A"/>',
  peintre:
    '<rect x="26" y="20" width="108" height="60" fill="#fff" stroke="E" stroke-width="2"/><rect x="26" y="20" width="60" height="60" fill="A" opacity=".55"/><rect x="72" y="70" width="44" height="16" rx="6" fill="E"/><rect x="90" y="86" width="8" height="22" fill="E"/>',
  couturiere:
    '<path d="M36 90h88v8H36z" fill="E"/><path d="M48 90V44a10 10 0 0 1 10-10h52a10 10 0 0 1 10 10v12H74v34z" fill="E"/><circle cx="106" cy="46" r="5" fill="#fff"/><path d="M78 56v20" stroke="A" stroke-width="3"/><path d="M60 98c10-8 30-8 40 0" stroke="A" stroke-width="4" fill="none"/>',
  developpeur:
    '<rect x="28" y="24" width="104" height="64" rx="6" fill="E"/><rect x="34" y="30" width="92" height="52" rx="2" fill="#fff"/><path d="M52 46l-8 10l8 10M108 46l8 10l-8 10" stroke="E" stroke-width="4" fill="none"/><path d="M86 44l-12 24" stroke="A" stroke-width="4"/><rect x="60" y="92" width="40" height="6" rx="3" fill="E"/>',
  graphiste:
    '<path d="M80 24c-30 0-50 18-50 40c0 16 12 22 22 20c8-2 8 6 14 10c18 10 64-6 64-34c0-22-22-36-50-36z" fill="#fff" stroke="E" stroke-width="3"/><circle cx="60" cy="50" r="7" fill="A"/><circle cx="82" cy="42" r="7" fill="E"/><circle cx="104" cy="52" r="7" fill="A" opacity=".6"/><circle cx="108" cy="72" r="7" fill="E" opacity=".6"/>',
};

@Component({
  selector: 'app-illustration',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg viewBox="0 0 160 120" role="img" [attr.aria-label]="libelle()">
    <rect width="160" height="120" [attr.fill]="fond()" />
    <g [attr.transform]="transformation()" [innerHTML]="motif()"></g>
  </svg>`,
  styles: `:host { display: block; border-radius: var(--rayon); overflow: hidden; border: 1px solid var(--bordure); }
    svg { display: block; width: 100%; height: auto; }`,
})
export class Illustration {
  private readonly sanitizer = inject(DomSanitizer);
  readonly photo = input.required<string>();

  private readonly parties = computed(() => {
    const [metier, numero] = this.photo().split('~');
    const m = (METIERS.some((x) => x.code === metier) ? metier : 'electricien') as Metier;
    let h = 0;
    for (const c of this.photo()) h = (h * 33 + c.charCodeAt(0)) >>> 0;
    return { metier: m, numero: Number(numero) || 1, h };
  });

  protected readonly fond = computed(() => FONDS[this.parties().h % FONDS.length]);
  protected readonly libelle = computed(() => `Illustration de réalisation : ${libelleMetier(this.parties().metier)}, image ${this.parties().numero}`);
  protected readonly transformation = computed(() => {
    const { h, numero } = this.parties();
    const dx = ((h >> 3) % 21) - 10;
    const dy = ((h >> 7) % 11) - 5;
    const s = 0.85 + ((numero * 7 + h) % 4) * 0.06;
    return `translate(${80 + dx} ${60 + dy}) scale(${s.toFixed(2)}) translate(-80 -60)`;
  });
  protected readonly motif = computed(() => {
    const { metier, h } = this.parties();
    const encre = ENCRES[(h >> 2) % ENCRES.length];
    // Contenu constant défini ci-dessus, jamais issu d'une saisie : il peut être inséré tel quel.
    return this.sanitizer.bypassSecurityTrustHtml(MOTIFS[metier].replaceAll('"E"', `"${encre}"`).replaceAll('"A"', '"#de8f2b"'));
  });
}
