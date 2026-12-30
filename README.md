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

## Travailler avec Claude

Clonez les trois dépôts côte à côte, puis lancez Claude Code dans le dépôt à modifier :

```bash
git clone https://github.com/Servi-Sur/servis-r-maquette.git
git clone https://github.com/Servi-Sur/servisur-back.git
git clone https://github.com/Servi-Sur/servisur-front.git
cd servis-r-maquette
claude
```

Claude lit seul les règles de [`CLAUDE.md`](CLAUDE.md). La maquette fait référence pour l'apparence : un changement se fait d'abord ici, puis dans `servisur-front`.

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
- lancer la visite guidée (11 étapes, moins de 6 minutes) : recherche, discussion avec photo, demande, acceptation et CRM, relance WhatsApp, devis modifié puis accepté en version 2, avis, accès refusé, coupure réseau, modération ;
- ouvrir la page **Couverture**, qui liste FP1–14, R1–R21 et FA1–17 avec leur statut et des liens directs ;
- ouvrir la page **Composants** (`#/composants`), qui montre les boutons, champs, tableaux et messages de l'application dans tous leurs états ;
- ouvrir l'**Aperçu mobile** : la maquette dans un téléphone simulé, avec l'installation de la PWA simulée ;
- réinitialiser la démo.

## Architecture

```
src/app/
  socle/        horloge simulée, store unique (signals + localStorage versionné), bus d'événements typé,
                réseau simulé (file d'attente idempotente), comptes, messages simulés, composants communs
  marketplace/  recherche, fiches, messagerie, demandes et cycle de vie, avis, modération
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
- La messagerie (FP14) est dans la marketplace et n'importe rien du CRM. Les devis y arrivent par le bus : `DevisEnvoye` (CRM vers marketplace), `DevisAccepte`, `DevisRefuse` et `ModificationDemandee` (marketplace vers CRM). Chaque événement figure au journal.
- Si l'état sauvegardé est absent, illisible ou d'une autre version, la maquette repart du jeu de démo. Le format est en version 3 depuis l'ajout de la messagerie.

## Messagerie (FP14, R16 à R21)

- Une conversation par couple client-professionnel, créée au premier message ou à la première étape (demande envoyée, acceptée, devis envoyé, modification demandée, devis accepté, prestation confirmée). Un appui sur une étape ouvre la demande ou le devis.
- Texte et photos : 4 photos au plus par message, aperçu et retrait avant l'envoi, compression en JPEG dans le navigateur (250 Ko visés par photo). Si le stockage du navigateur est plein, l'envoi est annulé avec un message clair. Trois illustrations d'exemple (`public/images/exemples/`) servent à la démo.
- États : en attente de réseau, envoyé, lu. Un message écrit réseau coupé part une seule fois au retour du réseau.
- Compte vérifié pour écrire, compris comme numéro confirmé par le code SMS (R1). Un visiteur peut écrire depuis « Contacter » : il est invité à se connecter, et son message est gardé.
- Bloquer et signaler. L'administrateur n'a aucune liste des conversations ; il lit une conversation seulement depuis un signalement (`/admin/conversations/…` refusé sinon).
- Devis : « Demander une modification » exige un commentaire ; le professionnel crée la version 2 (même numéro) ; l'ancienne reste consultable et ne peut plus être acceptée. Pour un client hors plateforme, le professionnel enregistre la réponse, y compris une demande de modification.
- Deux onglets ouverts se synchronisent par l'événement `storage` du navigateur.

## Apparence

- Orientation « A. Proche » : fond blanc, formes douces, action verte. Les couleurs, les rayons et les tailles sont des variables de `src/styles.css`, qui contient aussi les boutons, champs, tableaux et messages communs.
- Les boutons et les champs sont plus petits à la souris qu'au doigt : `--h-commande`, `--h-champ`, `--h-lien` et `--texte-champ`. Au doigt, un bouton se touche sur 44 px au moins.
- Sur téléphone, le client et le professionnel ont une barre du bas ; « Plus » ouvre tous leurs autres liens. Les liens de chaque rôle sont écrits une seule fois, dans `src/app/shell/menus.service.ts`.
- Sous 720 px, chaque ligne d'un tableau devient une carte : `data-nom` donne le nom de chaque donnée.

## Bibliothèques

- Angular seulement, pour l'application.
- `@playwright/test` (développement uniquement) : vérifier la maquette dans un vrai navigateur, comme demandé, et produire les PNG à partir des SVG.
- Police Figtree variable (licence OFL, `public/licences/Figtree-OFL.txt`), embarquée dans le dépôt : 20 Ko pour le latin, et 10 Ko de latin étendu chargés seulement si un caractère le demande.

## Ce qui est simulé

- **Code OTP (R1, FA7)** : le SMS n'est pas envoyé, il apparaît dans la boîte d'envoi. Code valable 10 minutes, 5 essais au maximum, renvoi possible. Quand le réseau simulé est coupé, l'envoi échoue et l'utilisateur peut réessayer (FA5).
- **Partage WhatsApp (R15)** : écran WhatsApp simulé, message prérempli, lien temporaire de 7 jours vers une vue publique lisible sans compte. Le jeu de démo contient un lien déjà expiré. Le vrai WhatsApp ne s'ouvre jamais.
- **Messagerie (FP14)** : pas de serveur ni de WebSocket ; les messages passent d'un rôle à l'autre par le stockage du navigateur. Pas de notification push : une notification interne prévient du premier message non lu.
- **Relance WhatsApp (R21)** : écran WhatsApp simulé, message prérempli et modifiable, lien `#/conversation/…` qui demande de se connecter. Disponible après l'acceptation, ou avant si le destinataire l'a autorisé (Grâce Nsimba oui, Patrick Mbuyi non).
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
