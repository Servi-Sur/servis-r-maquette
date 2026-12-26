# Servisûr, maquette interactive

Maquette cliquable de Servisûr : une marketplace de services reliée à un CRM pour les professionnels indépendants de Kinshasa.
Projet annuel ESGI, Mastère 2 Architecture des logiciels.

**Maquette, données fictives.** Personnes, numéros (+243 000 000 xxx) et adresses e-mail (@exemple.test) sont inventés.
La maquette n'utilise ni serveur, ni API, ni CDN. Tout tourne dans le navigateur, et l'état est gardé dans le `localStorage`.

Site publié : https://servi-sur.github.io/servis-r-maquette/

## Lancer en local

Il faut Node 24 (voir `.nvmrc`).

```bash
npm ci
npm start                 # http://localhost:4200
npm test                  # règles métier et intégration (Vitest)
npm run check:frontieres  # la marketplace et le CRM ne s'importent pas
npm run build             # build de production dans dist/servisur-maquette/browser
```

Pour vérifier le build comme sur GitHub Pages, c'est-à-dire servi sous un sous-dossier :

```bash
npm run build
npm run servir:sous-dossier   # http://localhost:4300/test-depot/
npm run test:e2e              # Playwright : sous-dossier, visite x2, liens Couverture, réseau coupé, captures 360/768/1440
```

Les tests Playwright utilisent Microsoft Edge installé sur le poste (`PW_CHANNEL=chrome` pour Chrome).

## Déployer sur GitHub Pages

1. Créer un dépôt vide sur GitHub, sans README.
2. Pousser le code :
   ```bash
   git remote add origin https://github.com/<organisation>/<depot>.git
   git branch -M main
   git push -u origin main
   ```
3. Sur GitHub, ouvrir **Settings > Pages**, puis choisir **Source : GitHub Actions**.
4. Le workflow `.github/workflows/deploy.yml` se lance à chaque push sur `main`. Il fait `npm ci`, vérifie les frontières, lance les tests, fait le build de production et publie `dist/servisur-maquette/browser`.
   Si le premier lancement a eu lieu avant l'étape 3, relancez-le depuis l'onglet **Actions** (bouton « Run workflow »).
5. Le site est publié sur `https://<organisation>.github.io/<depot>/`.

La maquette fonctionne dans n'importe quel sous-dossier, et un rechargement sur une page intérieure marche aussi, pour trois raisons :
- `base href="./"` ;
- le routage se fait par hash (`#/...`) ;
- tous les chemins sont relatifs.

Le fichier `.nojekyll` est publié avec le site. Il n'y a pas de service worker : seulement un manifeste avec l'icône.

## Utiliser la démo

La barre sombre en haut de l'écran appartient à la démo, pas à l'application. Elle permet de :
- changer de rôle : client, professionnel A, professionnel B, administrateur ou visiteur ;
- régler l'horloge simulée (+1 jour, aller à la date du rendez-vous) ;
- couper le réseau ;
- consulter la boîte d'envoi simulée (e-mails, WhatsApp) et le journal des événements ;
- lancer la visite guidée (8 étapes) ;
- ouvrir la page **Couverture**, qui liste FP1–13, R1–R14 et FA1–17 avec leur statut et des liens directs ;
- réinitialiser la démo.

## Architecture

```
src/app/
  socle/        horloge simulée, store unique (signals + localStorage versionné), bus d'événements typé,
                réseau simulé (file d'attente idempotente), comptes, messages simulés, composants communs
  marketplace/  recherche, fiches, demandes et cycle de vie, avis, modération
  crm/          fichier clients, planning, devis et factures, revenus
  shell/        mise en page et écrans qui assemblent les deux domaines (tableau de bord pro)
  demo/         jeu de données, barre de démo, visite guidée, page Couverture
```

- La marketplace et le CRM ne s'importent jamais : ils échangent des événements typés par le bus du socle. Par exemple, `DemandeAcceptee` crée ou complète la fiche client et ajoute le rendez-vous (FP13, R8). Le script `scripts/verifier-frontieres.mjs` le contrôle, aussi en CI.
- Les règles métier sont des fonctions pures et testées :
  - le cycle de vie, avec la table des transitions autorisées : toute autre transition lève une erreur ;
  - la réputation calculée, la proximité, les délais de modération ;
  - la numérotation, le passage du devis à la facture, les devises jamais additionnées ;
  - le contrôle d'accès entre professionnels.
- Si l'état sauvegardé est absent, illisible ou d'une autre version, la maquette repart du jeu de démo.

## Bibliothèques

- Angular seulement, pour l'application.
- `@playwright/test` (développement uniquement) : vérifier la maquette dans un vrai navigateur, comme demandé.
- Police Lato (licence OFL, `public/licences/Lato-OFL.txt`), embarquée dans le dépôt.

## Points à confirmer

- **Communes voisines.** La table (`src/app/socle/referentiel/communes.ts`) s'appuie sur Wikipédia. Ces paires, non sourcées, sont marquées « à confirmer » :
  - Gombe–Lingwala, Gombe–Kintambo ;
  - Kasa-Vubu–Kalamu, Kasa-Vubu–Lingwala ;
  - Kalamu–Limete, Limete–Masina ;
  - Masina–Nsele, Masina–Kimbanseke ;
  - Kimbanseke–Nsele, Kimbanseke–Kisenso, Kimbanseke–Mont-Ngafula.
- **Contradictions entre la consigne et les documents** (la consigne technique a été suivie) :
  - L'AFB (FA6) prévoit une carte OpenStreetMap et un GPS facultatif ; la maquette n'en a pas (aucun service externe).
  - Le cahier des charges parle d'une PWA installable ; la maquette n'a pas de service worker (manifeste seul).
