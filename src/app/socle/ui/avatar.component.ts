import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Avatar en initiales : aucune photo de personne dans la maquette. */
@Component({
  selector: 'app-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="avatar" [style.width.px]="taille()" [style.height.px]="taille()"
    [style.font-size.px]="taille() * 0.4" aria-hidden="true">{{ initiales() }}</span>`,
  styles: `.avatar { display: inline-flex; align-items: center; justify-content: center; border-radius: 50%;
    background: var(--vert-clair); color: var(--vert); font-weight: 600; flex: none; letter-spacing: .02em; }`,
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
}
