# Servisûr, maquette : consignes pour Claude

Cette maquette cliquable fait référence pour l'apparence et les textes de l'application `servisur-front`. Elle n'a ni serveur ni API : tout est simulé dans le navigateur, avec des données fictives.

- Ne la modifiez que si la personne le demande. Un changement d'apparence se décide en équipe, se fait d'abord ici, puis dans `servisur-front`.
- Travaillez sur une branche. Un envoi sur `main` publie le site : demandez l'accord avant tout `git push`.
- Les couleurs, la police et les tailles sont des variables de `src/styles.css`. N'en écrivez pas dans un composant.
- La page « Composants » (`#/composants`) montre chaque élément dans tous ses états. Mettez-la à jour avec eux.
- Un écran s'utilise de 320 à 1920 px, au clavier, et avec un zoom de 200 %.
- `marketplace` et `crm` ne s'importent jamais.
- Textes, code et commits en français. Téléphones d'exemple : `+243 000 000 xxx`.
- N'affaiblissez aucun test.

Avant de terminer :

```bash
npm test
npm run check:frontieres
npm run build
npm run test:e2e
```
