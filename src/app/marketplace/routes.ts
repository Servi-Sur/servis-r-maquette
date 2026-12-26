import { Routes } from '@angular/router';
import { exigerRole } from '../socle/garde-role';

/** Écrans publics et client de la marketplace. */
export const ROUTES_MARKETPLACE_PUBLIQUES: Routes = [
  { path: '', pathMatch: 'full', title: 'Accueil', loadComponent: () => import('./pages/accueil.page').then((m) => m.AccueilPage) },
  { path: 'recherche', title: 'Résultats', loadComponent: () => import('./pages/resultats.page').then((m) => m.ResultatsPage) },
  { path: 'professionnels/:id', title: 'Fiche du professionnel', loadComponent: () => import('./pages/fiche-pro.page').then((m) => m.FicheProPage) },
  { path: 'demande/:proId', title: 'Demande de prestation', canActivate: [exigerRole('client')], loadComponent: () => import('./pages/demande.page').then((m) => m.DemandePage) },
  { path: 'mes-demandes', title: 'Mes demandes', canActivate: [exigerRole('client')], loadComponent: () => import('./pages/mes-demandes.page').then((m) => m.MesDemandesPage) },
  { path: 'mes-demandes/:id', title: 'Suivi de la demande', canActivate: [exigerRole('client')], loadComponent: () => import('./pages/demande-client.page').then((m) => m.DemandeClientPage) },
  { path: 'mes-documents', title: 'Mes devis et factures', canActivate: [exigerRole('client')], loadComponent: () => import('./pages/mes-documents.page').then((m) => m.MesDocumentsPage) },
  // FP14 : messagerie côté client. « Contacter » est ouvert au visiteur, invité à se connecter à l'envoi.
  { path: 'contacter/:proId', title: 'Contacter un professionnel', loadComponent: () => import('./pages/contacter.page').then((m) => m.ContacterPage) },
  { path: 'messages', title: 'Messages', canActivate: [exigerRole('client')], loadComponent: () => import('./pages/messages.page').then((m) => m.MessagesPage) },
  { path: 'messages/:id', title: 'Conversation', canActivate: [exigerRole('client')], loadComponent: () => import('./pages/conversation.page').then((m) => m.ConversationPage) },
  { path: 'messages/:id/relance', title: 'Relancer sur WhatsApp', canActivate: [exigerRole('client')], loadComponent: () => import('./pages/relance.page').then((m) => m.RelancePage) },
  // R21 : lien envoyé par WhatsApp, qui demande de se connecter.
  { path: 'conversation/:id', title: 'Conversation', loadComponent: () => import('./pages/lien-conversation.page').then((m) => m.LienConversationPage) },
];

/** Écrans marketplace de l'espace professionnel. */
export const ROUTES_MARKETPLACE_PRO: Routes = [
  { path: 'fiche', title: 'Ma fiche', loadComponent: () => import('./pages/pro-fiche.page').then((m) => m.ProFichePage) },
  { path: 'verification', title: 'Vérification', loadComponent: () => import('./pages/pro-verification.page').then((m) => m.ProVerificationPage) },
  { path: 'avis', title: 'Mes avis', loadComponent: () => import('./pages/pro-avis.page').then((m) => m.ProAvisPage) },
  { path: 'messages', title: 'Messages', loadComponent: () => import('./pages/messages.page').then((m) => m.MessagesPage) },
  { path: 'messages/:id', title: 'Conversation', loadComponent: () => import('./pages/conversation.page').then((m) => m.ConversationPage) },
  { path: 'messages/:id/relance', title: 'Relancer sur WhatsApp', loadComponent: () => import('./pages/relance.page').then((m) => m.RelancePage) },
];

/** Vérification et modération. */
export const ROUTES_ADMIN: Routes = [
  { path: '', pathMatch: 'full', title: 'Dossiers à vérifier', loadComponent: () => import('./pages/admin-dossiers.page').then((m) => m.AdminDossiersPage) },
  { path: 'dossiers/:id', title: 'Dossier', loadComponent: () => import('./pages/admin-dossiers.page').then((m) => m.AdminDossiersPage) },
  { path: 'signalements', title: 'Signalements', loadComponent: () => import('./pages/admin-signalements.page').then((m) => m.AdminSignalementsPage) },
  { path: 'signalements/:id', title: 'Signalement', loadComponent: () => import('./pages/admin-signalements.page').then((m) => m.AdminSignalementsPage) },
  // R20 : une conversation n'est lisible par l'administrateur que si elle est signalée (aucune liste).
  { path: 'conversations/:id', title: 'Conversation signalée', loadComponent: () => import('./pages/admin-conversation.page').then((m) => m.AdminConversationPage) },
  { path: 'doublons', title: 'Doublons', loadComponent: () => import('./pages/admin-doublons.page').then((m) => m.AdminDoublonsPage) },
];
