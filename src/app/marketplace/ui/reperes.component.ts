import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Icone } from '../../socle/ui/icone.component';
import { StatutPrestation } from '../modeles';
import { LIBELLES_STATUT } from '../regles/cycle-de-vie';
import { Reputation } from '../regles/reputation';

/** Badge « vérifié » ou mention « non vérifié » (FP3, R6). Texte toujours présent. */
@Component({
  selector: 'app-badge-verification',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone],
  template: `@if (verifie()) {
      <span class="pastille ton-vert"><app-icone nom="verifie" [taille]="16" />Vérifié</span>
    } @else {
      <span class="pastille ton-ocre"><app-icone nom="attention" [taille]="16" />Non vérifié</span>
    }`,
})
export class BadgeVerification {
  readonly verifie = input.required<boolean>();
}

/** Note moyenne, nombre d'avis et de prestations confirmées (FP3). */
@Component({
  selector: 'app-reputation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone],
  template: `<span class="rep">
      @if (r().note !== null) {
        <span class="note"><app-icone nom="etoile" [taille]="16" [plein]="true" /><strong>{{ noteTexte() }}</strong><span class="visuellement-cache"> sur 5</span></span>
        <span>{{ r().nbAvis }} avis</span>
      } @else {
        <span class="discret">Pas encore d'avis</span>
      }
      <span aria-hidden="true">·</span>
      <span>{{ r().nbConfirmees }} prestation{{ r().nbConfirmees > 1 ? 's' : '' }} confirmée{{ r().nbConfirmees > 1 ? 's' : '' }}</span>
    </span>`,
  styles: `.rep { display: inline-flex; flex-wrap: wrap; gap: 4px 8px; align-items: center; font-size: .875rem; }
    .note { display: inline-flex; align-items: center; gap: 3px; } .note app-icone { color: var(--ocre); }`,
})
export class ReputationComponent {
  readonly r = input.required<Reputation>();
  protected readonly noteTexte = computed(() => this.r().note?.toLocaleString('fr-FR', { minimumFractionDigits: 1 }) ?? '');
}

const TONS: Record<StatutPrestation, { ton: string; icone: string }> = {
  envoyee: { ton: 'ton-bleu', icone: 'sablier' },
  acceptee: { ton: 'ton-vert', icone: 'check' },
  refusee: { ton: 'ton-rouge', icone: 'croix' },
  annulee: { ton: 'ton-gris', icone: 'croix' },
  realisee: { ton: 'ton-ocre', icone: 'outil' },
  confirmee: { ton: 'ton-vert', icone: 'verifie' },
};

@Component({
  selector: 'app-statut-prestation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone],
  template: `<span class="pastille" [class]="'pastille ' + style().ton"><app-icone [nom]="style().icone" [taille]="14" />{{ libelle() }}</span>`,
})
export class StatutPrestationComponent {
  readonly statut = input.required<StatutPrestation>();
  protected readonly style = computed(() => TONS[this.statut()]);
  protected readonly libelle = computed(() => LIBELLES_STATUT[this.statut()]);
}

/** Étoiles de 1 à 5, en lecture seule. */
@Component({
  selector: 'app-etoiles',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone],
  template: `<span class="etoiles" role="img" [attr.aria-label]="note() + ' sur 5'">
    @for (i of [1, 2, 3, 4, 5]; track i) { <app-icone nom="etoile" [taille]="16" [plein]="i <= note()" /> }
  </span>`,
  styles: `.etoiles { display: inline-flex; color: var(--ocre); }`,
})
export class Etoiles {
  readonly note = input.required<number>();
}
