import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const FONDS = ['#1d5b47', '#2f6f8f', '#7a4b8a', '#8a4f08', '#3f5a2a', '#5a4632', '#26545c', '#6b3a3a'];

/** Avatar en initiales : aucune photo de personne dans la maquette. */
@Component({
  selector: 'app-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="avatar" [style.background]="fond()" [style.width.px]="taille()" [style.height.px]="taille()"
    [style.font-size.px]="taille() * 0.4" aria-hidden="true">{{ initiales() }}</span>`,
  styles: `.avatar { display: inline-flex; align-items: center; justify-content: center; border-radius: 50%;
    color: #fff; font-weight: 600; flex: none; letter-spacing: .02em; }`,
})
export class Avatar {
  readonly nom = input.required<string>();
  readonly taille = input(44);
  protected readonly initiales = computed(() =>
    this.nom()
      .split(/[\s-]+/)
      .filter((m) => m.length > 1 || /[A-Z]/.test(m))
      .slice(0, 2)
      .map((m) => m[0].toUpperCase())
      .join(''),
  );
  protected readonly fond = computed(() => {
    let h = 0;
    for (const c of this.nom()) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return FONDS[h % FONDS.length];
  });
}
