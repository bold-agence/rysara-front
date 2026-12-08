# rysara-front

Site public de l'hôtel Rysara (Dakar) : présentation de l'hôtel, hébergements, réservation et contact,
en français et en anglais.

Angular 22 avec rendu côté serveur (SSR), sans zone.js. Les données (hébergements, disponibilités,
réservations, messages) viennent de l'API `rysara-api`.

## Prérequis

- Node.js 22.22, 24.15 ou 26 et plus (la CI utilise Node 26), npm 10 ou plus récent ;
- l'API `rysara-api` lancée en local pour les pages qui affichent des données.

## Installation

```bash
npm install
cp .env.example .env   # obligatoire : le serveur, `npm start` et `npm run build` le lisent
```

`npm install` installe aussi le hook git `pre-commit` (husky, via le script `prepare`).

## Configuration (variables du serveur)

Le site n'a **aucun fichier `environment`** : la configuration est lue par le serveur Node au
démarrage, dans le fichier `.env` à la racine du projet (jamais versionné ; modèle commenté :
`.env.example`). Le serveur lit `.env` lui-même (`src/server/server-environment.ts`, seul endroit
avec `src/server.ts` où `process.env` est lu) : serveur construit, `npm start`, et aussi
`npm run build`, dont le pré-rendu charge cette configuration. Une variable déjà définie dans le
terminal l'emporte sur `.env`, comme dans l'API. Changer une valeur demande de redémarrer le
serveur, pas de reconstruire le site.

**Aucune valeur par défaut** : s'il manque une variable obligatoire ou si une valeur est invalide,
le serveur refuse de démarrer et affiche toutes les erreurs d'un coup, par exemple
`Invalid environment: API_URL is required; SITE_URL is required. Copy .env.example to .env and fill it in (…)`.

| Variable           | Rôle                                                                     | Obligatoire |
| ------------------ | ------------------------------------------------------------------------ | ----------- |
| `NODE_ENV`         | `development` ou `production` (HSTS envoyé, localhost refusé comme hôte) | oui         |
| `PORT`             | Port d'écoute                                                            | oui         |
| `API_URL`          | Adresse publique de l'API, appelée par le navigateur                     | oui         |
| `SITE_URL`         | Adresse publique du site, sans chemin (canonique, hreflang, sitemap)     | oui         |
| `API_INTERNAL_URL` | Adresse de l'API vue du serveur (même chemin qu'`API_URL`)               | non         |
| `ALLOWED_HOSTS`    | Autres noms d'hôte acceptés, séparés par des virgules                    | non         |

- Le navigateur reçoit la partie publique (`apiUrl`, `siteUrl`) par `GET /config.json`, lu une
  seule fois au premier appel à l'API. Rien de secret : le site n'en a besoin d'aucun.
- Noms d'hôte acceptés (protection d'Angular contre les requêtes vers un hôte inconnu) : ceux
  d'`ALLOWED_HOSTS`, celui de `SITE_URL`, et `localhost` hors production.
- **CI** (`.github/workflows/ci.yml`) : l'étape de construction reçoit des valeurs d'exemple
  fictives dans son bloc `env:` ; aucun `.env` n'est versionné.
- **Playwright** lit aussi `.env` (même règle : le terminal l'emporte) ; `API_URL` y est
  obligatoire. Le serveur des captures reçoit toutes ses variables de `playwright.config.ts`
  (port 4000), le `.env` ne s'y applique pas.
- **En local, le site doit tourner sur le port 4200** : l'API n'accepte qu'une origine pour le
  site (`SITE_URL=http://localhost:4200` dans `rysara-api`). C'est le port de `npm start` comme du
  serveur construit.

## Scripts

| Commande                         | Rôle                                                               |
| -------------------------------- | ------------------------------------------------------------------ |
| `npm start`                      | Serveur de développement sur `http://localhost:4200` (français)    |
| `npm run start:en`               | Serveur de développement en anglais                                |
| `npm run extract-i18n`           | Extrait les textes à traduire dans `src/locale/messages.json`      |
| `npm run build`                  | Construction de production (navigateur + serveur SSR) dans `dist/` |
| `npm run serve:ssr:rysara-front` | Lance le serveur SSR construit (lit `.env`, port `PORT`)           |
| `npm test`                       | Tests unitaires (Vitest)                                           |
| `npm run lint`                   | ESLint sur `src/` et `e2e/` (TypeScript et templates HTML)         |
| `npm run format`                 | Met en forme tout le projet avec Prettier                          |
| `npm run format:check`           | Vérifie la mise en forme sans rien modifier                        |
| `npm run check:secrets`          | Cherche des secrets dans tout le dépôt (secretlint)                |
| `npm run visual:reference`       | Captures de référence du template (Playwright)                     |
| `npm run visual`                 | Construit le site et compare ses captures au template              |
| `npm run flex`                   | Construit le site et vérifie toutes les largeurs (320 à 2560 px)   |

## Traduction

Le français est servi à la racine (`/`), l'anglais sous `/en/`. Chaque langue est une construction
séparée (`@angular/localize`) ; les adresses finissent par une barre (`/notre-hotel/`).

- Textes marqués avec un identifiant fixe : `i18n="@@layout.menu.contact"` dans les templates,
  `` $localize`:@@home.pageTitle:…` `` dans le code.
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
- Les classes partagées par plusieurs pages restent globales (`.section`, `.chapter`, `.values`,
  `.assets-grid`, `.hscroll`, `.legal`, `.rf`…).
- **Spécificité** : dans le `.css` d'un composant, Angular ajoute un attribut à chaque élément du
  sélecteur. Une règle déplacée peut donc l'emporter sur une règle globale qui la corrigeait dans le
  template, ou deux règles déplacées peuvent s'inverser (`li + li` contre `li:nth-child(3)`). Les
  captures le montrent ; le correctif est commenté dans le `.css` concerné (voir Restaurant).
- Polices : fichiers woff2 dans `public/assets/fonts/`, extraits du CSS du template par
  `node scripts/extract-fonts.mjs` (licences OFL copiées à côté).

## Appels à l'API

- Services typés dans `src/app/core/data/` (un dossier par ressource, noms repris de
  `docs/lexicon.md` de l'API) : hébergements, icônes, services, paramètres, disponibilités,
  demandes de réservation (POST), messages (POST). Ils passent un chemin (`/accommodations`) ;
  l'intercepteur `apiBaseUrlInterceptor` le complète avec l'adresse de l'API.
- `HttpClient` avec `withFetch()`. Pendant le rendu serveur, les réponses sont glissées dans la
  page (transfer cache) : le navigateur ne redemande rien au premier affichage. Si
  `API_INTERNAL_URL` est fournie, `HTTP_TRANSFER_CACHE_ORIGIN_MAP` fait correspondre les deux
  adresses.
- **Erreurs** : toute erreur d'un appel devient une `ApiError` (statut, code stable, codes par
  champ, nuits en cause). Le texte affiché vient de `api-error-messages.ts` (français) et de
  `messages.en.json` (`error.*`, `field.*`) ; **le message anglais de l'API n'est jamais affiché**.
  Sans réponse : `NO_RESPONSE` ; code inconnu du site : `UNKNOWN` (champ : « Valeur invalide »). Un
  test vérifie que chaque code a ses deux textes. Ajouter un code de l'API : `error-codes.ts`,
  `api-error-messages.ts` et `messages.en.json`.
- **Cache du serveur** (`server-api-cache.ts`) : hébergements, icônes, services et paramètres sont
  gardés 60 s ; si l'API tombe (aucune réponse, 5xx, 429), la dernière réponse valide est resservie.
  Une 404 n'est jamais masquée. Disponibilités et envois de formulaires ne sont jamais gardés. Le
  serveur n'attend pas l'API plus de 5 s.

## Référencement

- `SeoService` (`src/app/core/seo/`) : titre, description, `robots` (`noindex`), adresse
  canonique absolue (`SITE_URL`), liens `hreflang` fr / en / x-default (le français), Open Graph,
  données structurées (`Hotel` sur l'accueil, `BreadcrumbList` sur Notre hôtel, Restaurant,
  Séminaires et une fiche). Une route les déclare dans `data.seo` (pages fixes : `staticPage()`
  dans `app.routes.ts`) ; une page dont les balises dépendent de l'API appelle `seo.update()`.
- Pages `noindex` : pages légales, confirmation, 404 et 503 (ni canonique ni hreflang).
- `robots.txt` et `sitemap.xml` sont produits par le serveur (`src/server/seo-files.ts`). Le
  sitemap reprend les pages de celui du template, plus une fiche par hébergement en ligne (lus dans
  l'API, gardés 60 s).

## Serveur SSR (`src/server.ts`)

- **En-têtes de sécurité** (`src/server/security-headers.ts`) : Content-Security-Policy,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`,
  `Permissions-Policy`, `Cross-Origin-Opener-Policy`, HSTS en production seulement (sans
  `includeSubDomains` tant que les domaines ne sont pas décidés).
- **CSP et nonce** : `src/index.html` porte un marqueur (`ngCspNonce="RYCSPNONCEPLACEHOLDER"`).
  Angular et la construction (CSS critique intégré dans la page) l'ajoutent à leurs `<style>` et
  `<script>` en ligne ; le serveur le remplace dans chaque page par un nonce tiré au hasard, le
  même que dans l'en-tête. Les attributs `style="…"` restent permis (`style-src-attr`).
- **Adresse du site** : le rendu Angular écrit l'origine réservée `https://site-url.rysara.invalid`
  à la place de `SITE_URL` (canonique, hreflang, Open Graph, données structurées) ; le serveur la
  remplace par `SITE_URL` dans chaque page envoyée (`src/server/site-url.ts`). Les pages
  pré-rendues à la construction restent donc justes quel que soit le domaine, sans reconstruire.
- **Compression** (gzip) de toutes les réponses.
- **Durées de cache** (`src/server/cache-headers.ts`) : fichiers à empreinte 1 an (`immutable`),
  `/assets/` 7 jours, `robots.txt` et `sitemap.xml` 1 heure, pages et `/config.json` toujours
  revalidées.
- **Redirections 301** (`src/server/redirects.ts`) : vers l'adresse avec barre finale
  (`/notre-hotel` → `/notre-hotel/`), anciennes adresses WordPress (`_redirects` du template), et
  anciennes adresses anglaises (`/en/notre-hotel/` → `/en/our-hotel/`). La partie `?…` est gardée.

## Rendu des pages et pages d'état

Mode de rendu de chaque route : `src/app/app.routes.server.ts`.

| Route (FR et EN)                                                          | Mode         |
| ------------------------------------------------------------------------- | ------------ |
| Accueil, Nos hébergements, fiches, Réservation                            | Serveur      |
| Notre hôtel, Restaurant, Séminaires, Contact, pages légales, Confirmation | Pré-rendu    |
| Toute autre adresse                                                       | Serveur, 404 |

Une page qui ne peut pas charger ses données affiche, **sous la même adresse**, la page 404
(hébergement inconnu ou masqué) ou la page « service momentanément indisponible » (statut 503,
`Retry-After: 120`) : voir `src/app/core/navigation/status-pages.ts`. Le pied de page de ces pages
n'a pas le bloc « Paiement sur place », comme la 404 du template.

Dans le navigateur, Angular reprend la page rendue par le serveur sans la refaire (hydratation,
`withI18nSupport()` dans `app.config.ts` : sans lui, les textes traduits empêchent l'hydratation et
toute la page est détruite puis recréée au démarrage).

Les pages pré-rendues (`dist/rysara-front/browser/**/index.html`) passent elles aussi par le
rendu Angular du serveur, qui les sert telles quelles : nonce et adresse du site y sont posés à
chaque requête.

## Captures (comparaison avec le template)

Playwright compare le site au template servi en local, en français et en anglais, en trois tailles
(375, 768 et 1440 px) :

- `e2e/visual/layout.visual.spec.ts` : la mise en page commune, sur la page Mentions légales, dans
  plusieurs états (en-tête en haut de page et noir, menu ouvert, panneau ouvert, pied de page…) ;
- `e2e/visual/pages.visual.spec.ts` : chaque page en entier (accueil, Notre hôtel, Nos
  hébergements, les 8 fiches, Restaurant, Séminaires, pages légales, confirmation), toutes images
  chargées, mouvements réduits, témoignages figés sur le premier. Sur les fiches du template, la
  bannière et la galerie (écrites dans ses pages) sont refaites avec les photos de l'API : la
  comparaison porte sur la mise en page, pas sur le choix des photos.

Les hébergements viennent de l'API locale avec les données du seed : `API_URL` du `.env` (ou du
terminal, qui l'emporte), API lancée avec `SITE_URL=http://localhost:4000` pour accepter le site des
captures. Exemple : `API_URL=http://localhost:3100/api npm run visual`.

Les images y sont décodées avant la capture (`decoding="sync"`, `img.decode()`) : sinon Chrome
efface parfois une image d'une longue page entre deux captures (« Failed to take two consecutive
stable screenshots »).

1. `npm run visual:reference` : captures du template (`../rysara-template`, ou le dossier indiqué
   par `RYSARA_TEMPLATE_DIR`) ;
2. `npm run visual` : construit le site, le lance (`NG_ALLOWED_HOSTS=localhost`) et compare.

## Flexibilité (toutes les largeurs)

`npm run flex` (`e2e/flex/flex.spec.ts`, même API locale que les captures) :

- chaque page, de 320 à 1920 px tous les 40 px, puis 2560 px : aucun élément visible ni texte ne
  sort de l'écran. Le template coupe tout débordement horizontal (`overflow-x: clip` sur html et
  body), une barre de défilement n'apparaît donc jamais : chaque élément est mesuré ;
- téléphones et tablette en paysage, avec le menu et le panneau « Réserver » ouverts ;
- zoom 200 % (fenêtre de 1280 px, soit 640 px de mise en page, densité de pixels 2).

`FLEX_SOURCE=template npx playwright test --project=flex` passe les pages françaises sur le
template, pour savoir si un débordement vient de lui.

Les captures et rapports (`e2e/visual/__screenshots__/`, `playwright-report/`, `test-results/`) ne
sont pas suivis par git. Le navigateur utilisé est le Chrome installé sur la machine
(`PLAYWRIGHT_CHANNEL` pour en choisir un autre, par exemple `chromium` après
`npx playwright install chromium`).

## Pages et composants partagés

- Pages : `src/app/pages/` (accueil, Notre hôtel, Nos hébergements, fiche d'un hébergement,
  Restaurant, Séminaires & Événements, pages légales, confirmation, 404, 503). L'élément hôte d'une page n'ajoute aucune boîte
  (`:host { display: contents }`).
- Composants partagés : `src/app/shared/components/` (bannière, bannière courte, sous-navigation,
  agrandissement des photos, témoignages, bloc contact, bandeau photo, calendrier de séjour,
  carrousel des hébergements). Leur
  hôte est l'élément du template lui-même (`<section ry-hero>`), le HTML reste identique ; leurs
  textes passent par des entrées.
- Directives : `src/app/shared/directives/` (apparition au défilement, parallaxe, galerie à
  glisser, logo qui s'ouvre, trait des valeurs au doigt).
- Hébergements : la liste vient de l'API (`AccommodationCatalogService`, hébergements en ligne
  seulement, gardée 60 s dans le navigateur) ; tout ce qui en affiche part de cette liste (cartes,
  sous-navigation, carrousels, panneau, sitemap) : un hébergement masqué n'apparaît nulle part, et
  sa fiche répond 404. Textes courts des cartes et caractéristiques fixes (douche, TV, cuisine…) :
  `src/app/core/data/accommodation/accommodation-texts.ts`, par slug et par catégorie ; un slug
  inconnu y prend l'intro de l'API. Icônes des équipements : GET /api/icons, dessinées seulement si
  elles ne contiennent que des tracés et des cercles (`icon-shapes.ts`), sinon l'étoile.

## Protection contre les secrets

Le code Angular est envoyé tel quel aux navigateurs : **il est public**. Il ne doit contenir aucun
secret (clé d'API, jeton, mot de passe, clé privée). Seule l'adresse de l'API figure dans la
configuration du site.

Quatre protections :

1. **Hook `pre-commit`** (`.husky/pre-commit`), lancé à chaque `git commit` :
   - refuse tout fichier `.env` ou `.env.*` indexé, dans n'importe quel dossier, même ajouté avec
     `git add -f` (seul `.env.example`, aux valeurs fictives, est permis) —
     voir `scripts/check-staged-files.mjs` ;
   - lance secretlint (règles recommandées) sur les fichiers indexés, via lint-staged
     (`.lintstagedrc.json`).
2. **Vérification à la main** : `npm run check:secrets` analyse tout le dépôt, fichiers commençant
   par un point compris. Les valeurs trouvées sont masquées dans le rapport.
3. **`.gitignore`** : `.env`, `.env.*` (sauf `.env.example`) ne sont jamais suivis.
4. **CI GitHub Actions** (`.github/workflows/ci.yml`), à chaque push et pull request : aucun
   fichier `.env` versionné, `check:secrets`, lint, mise en forme, tests unitaires, construction.
   Le hook local peut être contourné (`--no-verify`), pas la CI.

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
