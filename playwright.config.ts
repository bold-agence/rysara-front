/**
 * Comparaison visuelle (Playwright) entre le template de référence et le site Angular.
 *
 * - Le template est servi en lecture seule par e2e/support/static-server.mjs (port 5500) ;
 *   son dossier est ../rysara-template, ou la variable RYSARA_TEMPLATE_DIR.
 * - Le site est la construction SSR (dist/) lancée sur le port 4000 : `npm run build` d'abord.
 * - Chaque capture existe en 3 tailles d'écran. `npm run visual:reference` photographie le template
 *   (références, non versionnées) ; `npm run visual` photographie le site et le compare.
 * - Navigateur : le Chrome installé sur la machine (aucun téléchargement), ou PLAYWRIGHT_CHANNEL.
 * - Parcours de réservation (projet `booking`) : `npx playwright test --project=booking`.
 * - Page Contact (projet `contact`) : `npx playwright test --project=contact`.
 * - Liens et boutons (projet `links`), ancres et rideau image par image (projet `anchors`) :
 *   `npx playwright test --project=links --project=anchors`.
 * - Données : l'API locale avec les données du seed (API_URL du .env, ou du terminal qui l'emporte),
 *   lancée avec SITE_URL=http://localhost:4000 (le panneau la lit depuis le navigateur).
 */
// En premier : lecture du .env (une variable du terminal l'emporte), avant viewports.ts.
import './e2e/support/load-env';
import { defineConfig } from '@playwright/test';
import { API_URL, BASE_URLS, Source, VIEWPORTS, ViewportName } from './e2e/support/viewports';

const TEMPLATE_DIR = process.env['RYSARA_TEMPLATE_DIR'] ?? '../rysara-template';

const SOURCES: Source[] = ['template', 'site'];
const VIEWPORT_NAMES = Object.keys(VIEWPORTS) as ViewportName[];

export default defineConfig({
  testDir: './e2e',
  // Même nom de fichier pour le template et le site : la capture du site est comparée à celle du template.
  snapshotPathTemplate: '{testDir}/visual/__screenshots__/{arg}{ext}',
  workers: 2,
  // Une seconde tentative : sur une très longue page, Chrome laisse parfois une photo non peinte
  // pendant la capture pleine page (jamais la même). Un vrai écart échoue aux deux tentatives ; le
  // rapport signale les tests passés au second essai (« flaky »).
  retries: 1,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  expect: {
    toHaveScreenshot: {
      // Écart toléré : 0,5 % des pixels, avec une petite marge de couleur (lissage des polices).
      maxDiffPixelRatio: 0.005,
      threshold: 0.2,
      animations: 'disabled',
      caret: 'hide',
    },
  },
  use: {
    channel: process.env['PLAYWRIGHT_CHANNEL'] ?? 'chrome',
    // Mouvements réduits : ni Lenis, ni curseur, ni attente au chargement, des deux côtés.
    reducedMotion: 'reduce',
    // Les tests ajoutent leurs propres <style> (filigrane masqué, liste figée), sans nonce : la CSP
    // du site les bloquerait. Elle est vérifiée à part (en-têtes, navigateur sans violation).
    bypassCSP: true,
    locale: 'fr-FR',
    timezoneId: 'Africa/Dakar',
  },
  projects: [
    ...SOURCES.flatMap((source) =>
      VIEWPORT_NAMES.map((viewport) => ({
        name: `${source}-${viewport}`,
        testMatch: 'visual/**/*.spec.ts',
        metadata: { source, viewport },
        use: { baseURL: BASE_URLS[source], viewport: VIEWPORTS[viewport] },
      })),
    ),
    // Flexibilité (e2e/flex) : balayage des largeurs, paysage, zoom 200 %. Le site, ou le template
    // avec FLEX_SOURCE=template (pour comparer).
    {
      name: 'flex',
      testMatch: 'flex/**/*.spec.ts',
      use: {
        baseURL: BASE_URLS[process.env['FLEX_SOURCE'] === 'template' ? 'template' : 'site'],
        viewport: VIEWPORTS.desktop,
      },
    },
    // Parcours de réservation (e2e/booking) : le site seulement, comportements et montants de l'API.
    {
      name: 'booking',
      testMatch: 'booking/**/*.spec.ts',
      use: { baseURL: BASE_URLS.site, viewport: VIEWPORTS.desktop },
    },
    // Page Contact (e2e/contact) : le site seulement, formulaire et montants de l'API.
    {
      name: 'contact',
      testMatch: 'contact/**/*.spec.ts',
      use: { baseURL: BASE_URLS.site, viewport: VIEWPORTS.desktop },
    },
    // Liens et boutons (e2e/navigation/links) : le site seulement, en français et en anglais.
    {
      name: 'links',
      testMatch: 'navigation/links.spec.ts',
      use: { baseURL: BASE_URLS.site, viewport: VIEWPORTS.desktop },
    },
    // Ancres (e2e/navigation/anchors) : image par image, site et template. Défilement doux et rideau
    // actifs (les tests choisissent les mouvements réduits quand il le faut), CSP du site appliquée.
    {
      name: 'anchors',
      testMatch: 'navigation/anchors.spec.ts',
      use: {
        baseURL: BASE_URLS.site,
        viewport: VIEWPORTS.desktop,
        reducedMotion: 'no-preference',
        bypassCSP: false,
      },
    },
  ],
  webServer: [
    {
      command: `node e2e/support/static-server.mjs "${TEMPLATE_DIR}" 5500`,
      url: `${BASE_URLS.template}/`,
      reuseExistingServer: true,
    },
    {
      command: 'node dist/rysara-front/server/server.mjs',
      url: `${BASE_URLS.site}/`,
      reuseExistingServer: false,
      // Tout est donné ici : le .env du site (port 4200…) ne doit pas s'appliquer aux captures.
      env: {
        NODE_ENV: 'development',
        PORT: '4000',
        NG_ALLOWED_HOSTS: 'localhost',
        API_URL,
        API_INTERNAL_URL: '',
        SITE_URL: BASE_URLS.site,
        ALLOWED_HOSTS: '',
      },
    },
  ],
});
