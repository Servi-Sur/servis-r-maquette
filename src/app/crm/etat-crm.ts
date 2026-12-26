import { inject, Injectable } from '@angular/core';
import { Store } from '../socle/store';
import { EtatCrm } from './modeles';

export const TRANCHE_CRM = 'crm';

@Injectable({ providedIn: 'root' })
export class EtatCrmService {
  private readonly store = inject(Store);
  readonly etat = this.store.tranche<EtatCrm>(TRANCHE_CRM);

  modifier(fn: (e: EtatCrm) => EtatCrm): void {
    this.store.modifier<EtatCrm>(TRANCHE_CRM, fn);
  }

  id(prefixe: string): string {
    return this.store.nouvelId(prefixe);
  }
}
