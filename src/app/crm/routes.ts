import { Routes } from '@angular/router';

/** Servisûr Pro : écrans du CRM. */
export const ROUTES_CRM: Routes = [
  { path: 'clients', title: 'Fichier clients', loadComponent: () => import('./pages/clients.page').then((m) => m.ClientsPage) },
  { path: 'clients/nouveau', title: 'Ajouter un client', loadComponent: () => import('./pages/client-nouveau.page').then((m) => m.ClientNouveauPage) },
  { path: 'clients/:id', title: 'Fiche client', loadComponent: () => import('./pages/client-detail.page').then((m) => m.ClientDetailPage) },
  { path: 'planning', title: 'Planning', loadComponent: () => import('./pages/planning.page').then((m) => m.PlanningPage) },
  { path: 'devis', title: 'Devis et factures', loadComponent: () => import('./pages/documents.page').then((m) => m.DocumentsPage) },
  { path: 'devis/nouveau', title: 'Nouveau devis', loadComponent: () => import('./pages/devis-form.page').then((m) => m.DevisFormPage) },
  { path: 'devis/:id', title: 'Devis', loadComponent: () => import('./pages/devis-detail.page').then((m) => m.DevisDetailPage) },
  { path: 'devis/:id/modifier', title: 'Modifier le devis', loadComponent: () => import('./pages/devis-form.page').then((m) => m.DevisFormPage) },
  { path: 'factures/:id', title: 'Facture', loadComponent: () => import('./pages/facture-detail.page').then((m) => m.FactureDetailPage) },
  { path: 'documents/:type/:id/apercu', title: 'Aperçu imprimable', loadComponent: () => import('./pages/apercu.page').then((m) => m.ApercuPage) },
  { path: 'partage/:type/:id', title: 'Partager sur WhatsApp', loadComponent: () => import('./pages/partage-whatsapp.page').then((m) => m.PartageWhatsappPage) },
  { path: 'revenus', title: 'Revenus', loadComponent: () => import('./pages/revenus.page').then((m) => m.RevenusPage) },
];

/** R15 : vue publique d'un document partagé, lisible sans compte. */
export const ROUTE_DOCUMENT_PUBLIC: Routes[number] = {
  path: 'document/:jeton', title: 'Document partagé', loadComponent: () => import('./pages/document-public.page').then((m) => m.DocumentPublicPage),
};
