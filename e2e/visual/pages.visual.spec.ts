/**
 * Captures pleine page des pages de présentation, en français et en anglais, aux trois tailles
 * d'écran, comparées au template : accueil, Notre hôtel, Restaurant, Séminaires & Événements, pages
 * légales et confirmation.
 *
 * Pour comparer à l'identique :
 * - mouvements réduits (playwright.config.ts) : apparitions, logo et titres déjà en place ;
 * - images chargées tout de suite (`loading="lazy"` retiré) et attendues avant la capture ;
 * - éléments fixes masqués (barre « Réserver », bouton remonter), en-tête laissé en haut ;
 * - témoignages figés sur le premier (la rotation dépend du temps) ;
 * - template : section du carrousel des hébergements retirée (elle arrive avec la PR des hébergements) ;
 *   retirée et non masquée, sinon `.section + .section` réduirait encore le haut de la section suivante.
 */
import { Page, expect, test } from '@playwright/test';
import { Source, ViewportName } from '../support/viewports';

interface PageCase {
  readonly name: string;
  readonly template: { readonly fr: string; readonly en: string };
  readonly site: { readonly fr: string; readonly en: string };
}

const both = (fr: string, enSite: string) => ({
  template: { fr, en: `/en${fr}` },
  site: { fr, en: `/en${enSite}` },
});

const PAGES: readonly PageCase[] = [
  { name: 'home', ...both('/', '/') },
  { name: 'our-hotel', ...both('/notre-hotel/', '/our-hotel/') },
  { name: 'restaurant', ...both('/restaurant/', '/restaurant/') },
  { name: 'events', ...both('/seminaires/', '/meetings-events/') },
  { name: 'legal-notice', ...both('/mentions-legales/', '/legal-notice/') },
  { name: 'terms', ...both('/conditions-generales/', '/terms-and-conditions/') },
  { name: 'privacy', ...both('/politique-de-confidentialite/', '/privacy-policy/') },
  { name: 'confirmation', ...both('/confirmation-reservation/', '/booking-confirmation/') },
];

/** Éléments qui ne font pas partie de la page photographiée. */
const COMMON_STYLE =
  '.reserve-bar, .to-top { visibility: hidden !important; } ' +
  // Témoignages : le premier seulement (la rotation automatique dépend du temps).
  '.rv figure { opacity: 0 !important; } .rv figure:first-of-type { opacity: 1 !important; } ' +
  '.rv-dots button { background: transparent !important; } ' +
  '.rv-dots button:first-child { background: currentColor !important; }';

async function openPage(page: Page, path: string, source: Source): Promise<void> {
  await page.goto(path, { waitUntil: 'load' });
  await page.waitForFunction(() => document.body.classList.contains('ready'));
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.addStyleTag({ content: COMMON_STYLE });
  if (source === 'template') {
    // Carrousel des hébergements de l'accueil : pas encore sur le site.
    await page.evaluate(() => document.getElementById('hebergements')?.remove());
  }
  // Toutes les images, tout de suite, puis attente de leur chargement (ou de leur échec) et de leur
  // décodage : sans décodage synchrone, Chrome efface parfois une image d'une longue page entre
  // deux captures, qui ne sont alors jamais identiques.
  await page.evaluate(async () => {
    const images = [...document.images];
    for (const image of images) {
      image.loading = 'eager';
      image.decoding = 'sync';
    }
    await Promise.all(
      images.map((image) =>
        image.complete
          ? Promise.resolve()
          : new Promise((resolve) => {
              image.addEventListener('load', resolve, { once: true });
              image.addEventListener('error', resolve, { once: true });
            }),
      ),
    );
    await Promise.all(images.map((image) => image.decode().catch(() => undefined)));
  });
  await page.waitForTimeout(700);
}

for (const lang of ['fr', 'en'] as const) {
  test.describe(`Pages (${lang})`, () => {
    for (const pageCase of PAGES) {
      test(pageCase.name, async ({ page }, testInfo) => {
        // Pages longues, toutes les images chargées avant la capture.
        test.setTimeout(120_000);
        const { source, viewport } = testInfo.project.metadata as {
          source: Source;
          viewport: ViewportName;
        };
        await openPage(page, pageCase[source][lang], source);
        await expect(page).toHaveScreenshot(`page-${lang}-${viewport}-${pageCase.name}.png`, {
          fullPage: true,
          timeout: 30_000,
        });
      });
    }
  });
}
