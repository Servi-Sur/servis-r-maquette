import { inject, Injectable } from '@angular/core';
import { EtatSocleService } from './etat-socle';

/** Saisies en cours conservées sur le téléphone (FA4) : elles survivent à une coupure ou à un rechargement. */
@Injectable({ providedIn: 'root' })
export class Brouillons {
  private readonly socle = inject(EtatSocleService);

  lire<T>(cle: string): T | undefined {
    return this.socle.etat().brouillons[cle] as T | undefined;
  }

  ecrire<T>(cle: string, valeur: T): void {
    this.socle.modifier((s) => ({ ...s, brouillons: { ...s.brouillons, [cle]: valeur } }));
  }

  effacer(cle: string): void {
    this.socle.modifier((s) => {
      const { [cle]: _supprime, ...reste } = s.brouillons;
      return { ...s, brouillons: reste };
    });
  }
}
