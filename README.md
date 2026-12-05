# rysara-front

Site public de l'hôtel Rysara (Dakar) : présentation de l'hôtel, hébergements, réservation et contact,
en français et en anglais.

Angular 22 avec rendu côté serveur (SSR), sans zone.js. Les données (hébergements, disponibilités,
réservations, messages) viennent de l'API `rysara-api`.

## Prérequis

- Node.js 22 ou plus récent, npm 10 ou plus récent ;
- l'API `rysara-api` lancée en local pour les pages qui affichent des données.

## Installation

```bash
npm install
```

`npm install` installe aussi le hook git `pre-commit` (husky, via le script `prepare`).

## Scripts

| Commande                         | Rôle                                                               |
| -------------------------------- | ------------------------------------------------------------------ |
| `npm start`                      | Serveur de développement sur `http://localhost:4200`               |
| `npm run build`                  | Construction de production (navigateur + serveur SSR) dans `dist/` |
| `npm run serve:ssr:rysara-front` | Lance le serveur SSR construit (`dist/rysara-front/server/`)       |
| `npm test`                       | Tests unitaires (Vitest)                                           |
| `npm run lint`                   | ESLint sur `src/` (TypeScript et templates HTML)                   |
| `npm run format`                 | Met en forme tout le projet avec Prettier                          |
| `npm run format:check`           | Vérifie la mise en forme sans rien modifier                        |
| `npm run check:secrets`          | Cherche des secrets dans tout le dépôt (secretlint)                |

## Protection contre les secrets

Le code Angular est envoyé tel quel aux navigateurs : **il est public**. Il ne doit contenir aucun
secret (clé d'API, jeton, mot de passe, clé privée). Seule l'adresse de l'API figure dans la
configuration du site.

Trois protections :

1. **Hook `pre-commit`** (`.husky/pre-commit`), lancé à chaque `git commit` :
   - refuse tout fichier `.env` ou `.env.*` indexé, dans n'importe quel dossier, même ajouté avec
     `git add -f` (seul `.env.example`, aux valeurs fictives, est permis) —
     voir `scripts/check-staged-files.mjs` ;
   - lance secretlint (règles recommandées) sur les fichiers indexés, via lint-staged
     (`.lintstagedrc.json`).
2. **Vérification à la main** : `npm run check:secrets` analyse tout le dépôt, fichiers commençant
   par un point compris. Les valeurs trouvées sont masquées dans le rapport.
3. **`.gitignore`** : `.env`, `.env.*` (sauf `.env.example`) ne sont jamais suivis.

Configuration : `.secretlintrc.json` (règles) et `.secretlintignore` (dépendances, sorties de
construction, fichiers binaires).

Si le hook bloque un commit :

- fichier `.env` indexé : `git restore --staged <fichier>` ;
- secret détecté : retirer la valeur du fichier (la placer côté serveur ou dans l'API), puis
  indexer à nouveau. Si un secret a déjà été poussé, il doit être considéré comme compromis et
  changé, même après sa suppression de l'historique.

Les tests (unitaires et Playwright) n'utilisent que des données inventées : adresses
`@example.com`, numéros fictifs.

## Règles de code

### Langue

- Noms (fichiers, classes, variables, sélecteurs) en anglais.
- Commentaires et documentation en français.
- Messages de commit et descriptions de PR en français, avec un préfixe en anglais
  (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`…).
- Fins de ligne LF (`.gitattributes`, `.editorconfig`).

### Composants

- Préfixe `ry` : `ry-root`, `ry-header`, ou sélecteur d'attribut sur l'élément racine réel
  (`article[ry-room-card]`) pour garder le même DOM que le template de référence.
- Chaque composant a son dossier et **trois fichiers** : `nom.component.ts`, `nom.component.html`,
  `nom.component.css`. Aucun template ni style en ligne (vérifié par ESLint), même si la feuille de
  style est vide.
- Suffixes de fichiers et de classes : `.component` / `Component`, `.directive` / `Directive`,
  `.service` / `Service`, `.pipe`, `.guard`, `.resolver`, `.interceptor`. `ng generate` les ajoute
  tout seul (options dans `angular.json`).
- L'encapsulation des styles reste active (`ViewEncapsulation.None` interdit), pas de `::ng-deep`.

### Dossiers et dépendances

Le code de `src/app/` est rangé en quatre dossiers. Le sens des imports est vérifié par ESLint
(règle locale `ry/layer-boundaries` dans `eslint.config.js`) :

| Dossier   | Contenu                                         | Ne peut pas importer           |
| --------- | ----------------------------------------------- | ------------------------------ |
| `core/`   | Services, modèles, configuration, intercepteurs | `shared/`, `layout/`, `pages/` |
| `shared/` | Composants et outils réutilisables              | `layout/`, `pages/`            |
| `layout/` | En-tête, menu, pied de page, rideau…            | `pages/`                       |
| `pages/`  | Une page par sous-dossier                       | `layout/`, ni une autre page   |

### TypeScript et qualité

- TypeScript en mode `strict`, templates Angular vérifiés (`strictTemplates`, `strictStandalone`).
- `process.env` n'est lu que dans le code serveur (`src/server.ts`, `*.server.ts`, `src/server/`).
- ESLint (`npm run lint`) et Prettier (`npm run format:check`) doivent passer avant une PR.

## À décider

Ces points attendent une décision. En attendant, le projet utilise les valeurs de développement
ci-dessous.

| Sujet                 | Valeur de développement                                             | À décider                                                                  |
| --------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Serveur Node (SSR)    | `npm run serve:ssr:rysara-front` en local                           | Hébergeur, version de Node, gestion du processus, proxy devant le serveur  |
| Domaine de production | Site `http://localhost:4200`, API `http://localhost:3000`           | Domaines du site et de l'API (l'API n'accepte qu'une origine : `SITE_URL`) |
| Stockage des photos   | Chemins `/assets/…` renvoyés par l'API, fichiers servis par le site | Photos servies par le site, par l'API ou par un stockage externe           |
