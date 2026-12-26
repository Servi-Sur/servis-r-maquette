# Servisûr, maquette interactive

Maquette cliquable de Servisûr : une marketplace de services reliée à un CRM pour les professionnels indépendants de Kinshasa.
Projet annuel ESGI, Mastère 2 Architecture des logiciels.

**Maquette, données fictives.** Personnes et numéros (+243 000 000 xxx) sont inventés.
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

### Aperçu du lien (Open Graph)

`src/index.html` contient les balises Open Graph écrites en dur (titre, description, image `images/apercu.png` de 1200 × 630).
`og:url` et `og:image` exigent une adresse complète. Le workflow remplace donc le marqueur `__URL_PAGES__` par l'adresse Pages du dépôt, donnée par `actions/configure-pages`, puis vérifie qu'il n'en reste aucun.
Il y a un seul aperçu pour tout le site : c'est une limite normale d'un site statique.

Les PNG (logo, icônes 180, 192 et 512, image d'aperçu) sont produits à partir des SVG fournis avec `node scripts/generer-images.mjs`.

### Sous-dossier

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
- consulter la boîte d'envoi simulée et le journal des événements. La boîte d'envoi joue le rôle de MessagePit : elle contient les SMS de code (OTP) et les messages WhatsApp ;
- lancer la visite guidée (8 étapes) ;
- ouvrir la page **Couverture**, qui liste FP1–13, R1–R15 et FA1–17 avec leur statut et des liens directs ;
- ouvrir l'**Aperçu mobile** : la maquette dans un téléphone simulé, avec l'installation de la PWA simulée ;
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
- `@playwright/test` (développement uniquement) : vérifier la maquette dans un vrai navigateur, comme demandé, et produire les PNG à partir des SVG.
- Police Lato (licence OFL, `public/licences/Lato-OFL.txt`), embarquée dans le dépôt.

## Ce qui est simulé

- **Code OTP (R1, FA7)** : le SMS n'est pas envoyé, il apparaît dans la boîte d'envoi. Code valable 10 minutes, 5 essais au maximum, renvoi possible. Quand le réseau simulé est coupé, l'envoi échoue et l'utilisateur peut réessayer (FA5).
- **Partage WhatsApp (R15)** : écran WhatsApp simulé, message prérempli, lien temporaire de 7 jours vers une vue publique lisible sans compte. Le jeu de démo contient un lien déjà expiré. Le vrai WhatsApp ne s'ouvre jamais.
- **Carte et GPS (FA6)** : plan schématique des 24 communes dessiné en SVG local, positions approximatives. La position GPS facultative d'une demande est fictive. Aucune tuile ni aucun service de géocodage.
- **PWA** : pas de service worker, comme le demande la consigne (un ancien cache fausserait la démo). Le manifeste et les icônes PNG sont en place, et l'installation est montrée dans l'aperçu mobile. GitHub Pages accepterait un service worker : la limite vient de la consigne, pas de l'hébergeur.

## Points à confirmer

- **Communes voisines.** La table (`src/app/socle/referentiel/communes.ts`) s'appuie sur Wikipédia. Ces paires, non sourcées, sont marquées « à confirmer » :
  - Gombe–Lingwala, Gombe–Kintambo ;
  - Kasa-Vubu–Kalamu, Kasa-Vubu–Lingwala ;
  - Kalamu–Limete, Limete–Masina ;
  - Masina–Nsele, Masina–Kimbanseke ;
  - Kimbanseke–Nsele, Kimbanseke–Kisenso, Kimbanseke–Mont-Ngafula.
- **Écarts entre la consigne et les documents** :
  - L'AFB (FA6, IMP11) prévoit une carte OpenStreetMap et un GPS facultatif. La maquette les simule sans service externe.
  - Le cahier des charges prévoit une PWA installable. La maquette n'a pas de service worker ; l'installation est simulée.
