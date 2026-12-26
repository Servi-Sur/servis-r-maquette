import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Comptes } from './comptes.service';
import { Role } from './socle.modeles';

/** Garde de route par rôle. Visiteur : vers la connexion ; autre rôle : vers « Accès refusé ». */
export function exigerRole(role: Role): CanActivateFn {
  return (_route, etat) => {
    const comptes = inject(Comptes);
    const router = inject(Router);
    const c = comptes.courant();
    if (c?.role === role) return true;
    if (!c) return router.createUrlTree(['/compte/connexion'], { queryParams: { retour: etat.url } });
    return router.createUrlTree(['/acces-refuse']);
  };
}
