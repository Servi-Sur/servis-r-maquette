import { Routes } from '@angular/router';

/** Écrans du socle : comptes et notifications. */
export const ROUTES_COMPTE: Routes = [
  { path: 'compte/connexion', title: 'Se connecter', loadComponent: () => import('./pages/connexion.page').then((m) => m.ConnexionPage) },
  { path: 'compte/inscription', title: 'Créer un compte', loadComponent: () => import('./pages/inscription.page').then((m) => m.InscriptionPage) },
  { path: 'compte/activation/:id', title: 'Activer le compte', loadComponent: () => import('./pages/activation.page').then((m) => m.ActivationPage) },
];

export const ROUTE_MES_DONNEES = { title: 'Mes données', loadComponent: () => import('./pages/mes-donnees.page').then((m) => m.MesDonneesPage) };
export const ROUTE_NOTIFICATIONS = { title: 'Notifications', loadComponent: () => import('./pages/notifications.page').then((m) => m.NotificationsPage) };
