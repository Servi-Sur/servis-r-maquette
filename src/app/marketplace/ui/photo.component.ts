import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { PhotoJointe } from '../modeles';
import { libellePhoto } from '../regles/messagerie';

/** Photo jointe à un message : illustration d'exemple de la démo ou photo compressée dans le navigateur. */
@Component({
  selector: 'app-photo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<img [src]="src()" [alt]="libelle()" loading="lazy" decoding="async" />`,
  styles: `:host { display: block; border-radius: var(--rayon); overflow: hidden; border: 1px solid var(--bordure); background: #fff; }
    img { display: block; width: 100%; height: 100%; object-fit: cover; aspect-ratio: 4 / 3; }`,
})
export class Photo {
  readonly photo = input.required<PhotoJointe>();
  protected readonly src = computed(() => {
    const p = this.photo();
    return p.source === 'exemple' ? `images/exemples/${p.nom}.svg` : p.dataUrl;
  });
  protected readonly libelle = computed(() => libellePhoto(this.photo()));
}
