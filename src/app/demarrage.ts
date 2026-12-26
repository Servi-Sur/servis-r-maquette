import { EnvironmentProviders, inject, makeEnvironmentProviders, provideAppInitializer } from '@angular/core';
import { EcouteursCrm } from './crm/ecouteurs-crm';
import { creerJeuDeDemo } from './demo/donnees/jeu-de-donnees';
import { EcouteursMarketplace } from './marketplace/ecouteurs-marketplace';
import { FABRIQUE_ETAT_INITIAL } from './socle/store';

/**
 * Racine de composition : c'est le seul endroit qui connaît les deux domaines
 * et le jeu de démo. Il branche les écouteurs de chaque domaine sur le bus du socle.
 */
export function provideServisur(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: FABRIQUE_ETAT_INITIAL, useValue: creerJeuDeDemo },
    provideAppInitializer(() => {
      inject(EcouteursMarketplace).demarrer();
      inject(EcouteursCrm).demarrer();
    }),
  ]);
}
