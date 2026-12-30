import { Routes } from '@angular/router';
import { ROUTE_DOCUMENT_PUBLIC, ROUTES_CRM } from './crm/routes';
import { ROUTES_ADMIN, ROUTES_MARKETPLACE_PRO, ROUTES_MARKETPLACE_PUBLIQUES } from './marketplace/routes';
import { exigerRole } from './socle/garde-role';
import { ROUTE_MES_DONNEES, ROUTE_NOTIFICATIONS, ROUTES_COMPTE } from './socle/routes';
import { PageAccesRefuse, PageIntrouvable } from './socle/ui/acces-refuse.component';
import { LayoutEspace } from './shell/layout-espace.component';
import { LayoutPublic } from './shell/layout-public.component';

/** Assemblage des écrans des trois parties (marketplace, CRM, socle) et de la démo. */
export const routes: Routes = [
  {
    path: 'espace-pro',
    component: LayoutEspace,
    canActivate: [exigerRole('pro')],
    children: [
      { path: '', pathMatch: 'full', title: 'Tableau de bord', loadComponent: () => import('./shell/tableau-de-bord.page').then((m) => m.TableauDeBordPage) },
      { path: 'demandes', title: 'Demandes reçues', loadComponent: () => import('./shell/pro-demandes.page').then((m) => m.ProDemandesPage) },
      { path: 'demandes/:id', title: 'Demande reçue', loadComponent: () => import('./shell/pro-demande-detail.page').then((m) => m.ProDemandeDetailPage) },
      ...ROUTES_MARKETPLACE_PRO,
      ...ROUTES_CRM,
      { path: 'notifications', ...ROUTE_NOTIFICATIONS },
      { path: 'mes-donnees', ...ROUTE_MES_DONNEES },
    ],
  },
  { path: 'admin', component: LayoutEspace, canActivate: [exigerRole('admin')], children: ROUTES_ADMIN },
  {
    path: '',
    component: LayoutPublic,
    children: [
      ...ROUTES_MARKETPLACE_PUBLIQUES,
      ...ROUTES_COMPTE,
      { path: 'compte/mes-donnees', ...ROUTE_MES_DONNEES },
      { path: 'notifications', canActivate: [exigerRole('client')], ...ROUTE_NOTIFICATIONS },
      ROUTE_DOCUMENT_PUBLIC,
      { path: 'apercu-mobile', title: 'Aperçu de la version mobile', loadComponent: () => import('./demo/apercu-mobile/apercu-mobile.page').then((m) => m.ApercuMobilePage) },
      { path: 'couverture', title: 'Couverture fonctionnelle', loadComponent: () => import('./demo/couverture/couverture.page').then((m) => m.CouverturePage) },
      { path: 'composants', title: 'Composants', loadComponent: () => import('./demo/composants/composants.page').then((m) => m.ComposantsPage) },
      { path: 'acces-refuse', title: 'Accès refusé', component: PageAccesRefuse },
      { path: '**', title: 'Page introuvable', component: PageIntrouvable },
    ],
  },
];
