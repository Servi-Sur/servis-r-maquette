import { inject, Injectable } from '@angular/core';
import { EtatSocle } from './socle.modeles';
import { Store } from './store';

export const TRANCHE_SOCLE = 'socle';

/** Accès typé à la tranche du socle dans le store unique. */
@Injectable({ providedIn: 'root' })
export class EtatSocleService {
  private readonly store = inject(Store);
  readonly etat = this.store.tranche<EtatSocle>(TRANCHE_SOCLE);

  modifier(fn: (e: EtatSocle) => EtatSocle): void {
    this.store.modifier<EtatSocle>(TRANCHE_SOCLE, fn);
  }

  id(prefixe: string): string {
    return this.store.nouvelId(prefixe);
  }
}
