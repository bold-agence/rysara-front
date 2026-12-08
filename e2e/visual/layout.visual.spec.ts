/**
 * Captures de la mise en page commune (en-tête, menu, panneau, pied de page, barre, bouton remonter,
 * écran de chargement), en français et en anglais, comparées au template.
 *
 * Page comparée : « Mentions légales », des deux côtés (bannière noire courte). Seule la mise en page
 * est photographiée : le contenu propre à la page est masqué ou hors champ. Les pages elles-mêmes sont
 * comparées dans pages.visual.spec.ts.
 */
import { Page, expect, test } from '@playwright/test';
import { Source, ViewportName } from '../support/viewports';

const PAGES: Record<Source, Record<'fr' | 'en', string>> = {
  template: { fr: '/mentions-legales/', en: '/en/mentions-legales/' },
  site: { fr: '/mentions-legales/', en: '/en/legal-notice/' },
};

/** Le filigrane de la bannière dépend de la hauteur de la bannière, donc du contenu de la page. */
const HIDE_PAGE_ARTWORK = '.res-hero .watermark { visibility: hidden !important; }';

/** Zone de la liste des hébergements du panneau, à hauteur fixe pour comparer la coquille seule. */
const BOOKING_LIST_PLACEHOLDER =
  '.bk-rooms > * { visibility: hidden !important; } ' +
  '@media (max-width: 900px) { .bk-rooms { height: 400px !important; overflow: hidden !important; } }';

/** Ouvre la page et attend la fin du chargement (classe `ready`) et des polices. */
async function openPage(page: Page, path: string): Promise<void> {
  await page.goto(path, { waitUntil: 'load' });
  await page.waitForFunction(() => document.body.classList.contains('ready'));
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.addStyleTag({ content: HIDE_PAGE_ARTWORK });
  // La ligne de l'écran de chargement se trace 350 à 500 ms après l'ouverture.
  await page.waitForTimeout(700);
}

for (const lang of ['fr', 'en'] as const) {
  test.describe(`Mise en page (${lang})`, () => {
    let viewport: ViewportName;
    const shot = (state: string) => `${lang}-${viewport}-${state}.png`;

    test.beforeEach(async ({ page }, testInfo) => {
      const { source, viewport: name } = testInfo.project.metadata as {
        source: Source;
        viewport: ViewportName;
      };
      viewport = name;
      await openPage(page, PAGES[source][lang]);
    });

    test('en-tête en haut de page', async ({ page }) => {
      await expect(page.locator('#header')).toHaveScreenshot(shot('header-top'));
    });

    test('en-tête noir après la bannière', async ({ page }) => {
      await page.evaluate(() =>
        window.scrollTo(0, (document.getElementById('hero')?.offsetHeight ?? 0) + 40),
      );
      await expect(page.locator('#header')).toHaveClass(/solid/);
      await page.waitForTimeout(300);
      await expect(page.locator('#header')).toHaveScreenshot(shot('header-solid'));
    });

    test('menu ouvert', async ({ page }) => {
      await page.click('#menuBtn');
      await expect(page.locator('body')).toHaveClass(/menu-open/);
      await page.waitForTimeout(1200);
      await expect(page).toHaveScreenshot(shot('menu-open'));
    });

    test('panneau de réservation ouvert', async ({ page }) => {
      await page.click('.header__right [data-open-book]');
      await expect(page.locator('body')).toHaveClass(/book-open/);
      await page.waitForTimeout(1200);
      // La liste des hébergements vient des données (simulées dans le template, API plus tard) :
      // même hauteur des deux côtés (elle est dans le flux sous 900 px), contenu masqué.
      await page.addStyleTag({ content: BOOKING_LIST_PLACEHOLDER });
      await expect(page).toHaveScreenshot(shot('booking-open'), {
        mask: [page.locator('.bk-rooms')],
      });
    });

    test('pied de page', async ({ page }) => {
      // Le contenu de la page est retiré : le pied de page commence en haut, à un pixel entier
      // (sinon sa position dépend de la hauteur du contenu, différente d'une page à l'autre).
      await page.addStyleTag({
        content:
          'main { display: none !important; } .reserve-bar, .to-top { visibility: hidden !important; }',
      });
      await expect(page.locator('footer.footer')).toHaveScreenshot(shot('footer'));
    });

    test('barre « Réserver »', async ({ page }) => {
      await expect(page.locator('.reserve-bar')).toHaveScreenshot(shot('reserve-bar'));
    });

    test('bouton remonter', async ({ page }) => {
      await page.addStyleTag({ content: 'main, footer { visibility: hidden !important; }' });
      await page.evaluate(() => window.scrollTo(0, window.innerHeight * 1.2));
      await expect(page.locator('.to-top')).toHaveClass(/show/);
      await page.waitForTimeout(300);
      await expect(page.locator('.to-top')).toHaveScreenshot(shot('back-to-top'));
    });

    test('écran de chargement', async ({ page }) => {
      await page.evaluate(() => document.getElementById('loader')?.classList.remove('done'));
      await page.waitForTimeout(300);
      await expect(page).toHaveScreenshot(shot('loader'));
    });
  });
}
