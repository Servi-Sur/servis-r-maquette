import { inject, Injectable } from '@angular/core';
import { Store } from '../socle/store';
import { EtatMarketplace } from './modeles';

export const TRANCHE_MARKETPLACE = 'marketplace';

@Injectable({ providedIn: 'root' })
export class EtatMarketplaceService {
  private readonly store = inject(Store);
  readonly etat = this.store.tranche<EtatMarketplace>(TRANCHE_MARKETPLACE);

  modifier(fn: (e: EtatMarketplace) => EtatMarketplace): void {
    this.store.modifier<EtatMarketplace>(TRANCHE_MARKETPLACE, fn);
  }

  id(prefixe: string): string {
    return this.store.nouvelId(prefixe);
  }
}
