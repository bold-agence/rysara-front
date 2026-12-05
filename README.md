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
| `npm start`                      | Serveur de développement sur `http://localhost:4200` (français)    |
| `npm run start:en`               | Serveur de développement en anglais                                |
| `npm run extract-i18n`           | Extrait les textes à traduire dans `src/locale/messages.json`      |
| `npm run build`                  | Construction de production (navigateur + serveur SSR) dans `dist/` |
| `npm run serve:ssr:rysara-front` | Lance le serveur SSR construit (`dist/rysara-front/server/`)       |
| `npm test`                       | Tests unitaires (Vitest)                                           |
| `npm run lint`                   | ESLint sur `src/` et `e2e/` (TypeScript et templates HTML)         |
| `npm run format`                 | Met en forme tout le projet avec Prettier                          |
| `npm run format:check`           | Vérifie la mise en forme sans rien modifier                        |
| `npm run check:secrets`          | Cherche des secrets dans tout le dépôt (secretlint)                |
| `npm run visual:reference`       | Captures de référence du template (Playwright)                     |
| `npm run visual`                 | Construit le site et compare ses captures au template              |

## Traduction

Le français est servi à la racine (`/`), l'anglais sous `/en/`. Chaque langue est une construction
séparée (`@angular/localize`) ; les adresses finissent par une barre (`/notre-hotel/`).

- Textes marqués avec un identifiant fixe : `i18n="@@layout.menu.contact"` dans les templates,
  `` $localize`:@@home.draft.pageTitle:…` `` dans le code.
- Traductions anglaises : `src/locale/messages.en.json`. Après l'ajout d'un texte, lancer
  `npm run extract-i18n`, puis reporter le nouvel identifiant dans `messages.en.json`.
- La construction échoue s'il manque une traduction ou si un identifiant est en double.
- Adresses des pages dans chaque langue : `ROUTE_PATHS` (`src/app/core/i18n/route-paths.ts`). Dans
  les templates : `[routerLink]="'ourHotel' | routePath"`.
- Coordonnées de l'hôtel et liens externes : un seul fichier,
  `src/app/core/constants/hotel.constants.ts`.

## Styles et polices

- `src/styles/rysara.css` : la feuille du template, sans réécriture. Les règles d'un composant
  partent dans son `.css` (sélecteur d'hôte `:host`, classes de `<body>` avec `:host-context(…)`,
  jamais `::ng-deep`). Le fichier est exclu de Prettier pour rester comparable au template.
- `src/styles/additions.css` : ce que le template n'avait pas (lien « Aller au contenu », texte
  réservé aux lecteurs d'écran).
- `node scripts/css-inventory.mjs [--out rapport.md]` classe chaque règle du template (déplacée,
  globale, à traiter, morte) et échoue si le CSS du site ne correspond pas à ce classement.
- Polices : fichiers woff2 dans `public/assets/fonts/`, extraits du CSS du template par
  `node scripts/extract-fonts.mjs` (licences OFL copiées à côté).

## Captures (comparaison avec le template)

Playwright compare le site au template servi en local, en trois tailles (375, 768 et 1440 px) et
dans plusieurs états (en-tête en haut de page et noir, menu ouvert, panneau ouvert, pied de page…).

1. `npm run visual:reference` : captures du template (`../rysara-template`, ou le dossier indiqué
   par `RYSARA_TEMPLATE_DIR`) ;
2. `npm run visual` : construit le site, le lance (`NG_ALLOWED_HOSTS=localhost`) et compare.

Les captures et rapports (`e2e/visual/__screenshots__/`, `playwright-report/`, `test-results/`) ne
sont pas suivis par git. Le navigateur utilisé est le Chrome installé sur la machine
(`PLAYWRIGHT_CHANNEL` pour en choisir un autre, par exemple `chromium` après
`npx playwright install chromium`).

## Pages provisoires

L'accueil (`src/app/pages/home/`) et la page 404 (`src/app/pages/not-found/`) sont provisoires :
elles servent à tester la mise en page et seront remplacées par les vraies pages.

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
