import { computed, inject, Injectable } from '@angular/core';
import { BusEvenements } from './bus.service';
import { EtatSocleService } from './etat-socle';
import { ajouterJours, Horodatage } from './temps';

/** Horloge simulée : seule source de « maintenant » dans l'application. */
@Injectable({ providedIn: 'root' })
export class Horloge {
  private readonly socle = inject(EtatSocleService);
  private readonly bus = inject(BusEvenements);

  readonly maintenant = computed(() => this.socle.etat().horloge);

  avancerJours(n: number): void {
    this.allerA(ajouterJours(this.maintenant(), n));
  }

  allerA(h: Horodatage): void {
    const de = this.maintenant();
    if (h === de) return;
    this.socle.modifier((s) => ({ ...s, horloge: h }));
    this.bus.publier({ type: 'HorlogeAvancee', de, a: h });
  }
}
