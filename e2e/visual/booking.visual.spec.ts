/**
 * Page Réservation, étape Séjour : captures pleine page comparées au template, en français et en
 * anglais, aux trois tailles d'écran, dans cinq états :
 * - sans dates ;
 * - avec dates (prix du séjour) ;
 * - hébergement choisi et deux services cochés (services, récapitulatif, barre du bas) ;
 * - trop de personnes (encadré « Aucun hébergement pour 3 adultes ») ;
 * - onglet vide (2 chambres : les appartements, d'une seule unité, sont masqués).
 *
 * Mêmes réglages que pages.visual.spec.ts (mouvements réduits, images chargées, éléments fixes
 * masqués). Les dates sont fixes (mars 2027) : à avancer quand elles seront passées.
 */
import { Page, expect, test } from '@playwright/test';
import { Source, ViewportName } from '../support/viewports';

const STAY = 'in=2027-03-10&out=2027-03-13';

interface BookingCase {
  readonly name: string;
  /** Paramètres de l'adresse, pour le template et pour le site (noms de catégorie différents). */
  readonly query: { readonly template: string; readonly site: string };
  /** Services à cocher après le chargement. */
  readonly extras?: readonly string[];
}

const same = (query: string) => ({ template: query, site: query });

const CASES: readonly BookingCase[] = [
  { name: 'no-dates', query: same('') },
  { name: 'dates', query: same(`?${STAY}`) },
  {
    name: 'room-extras',
    query: same(`?${STAY}&room=chambre-standard`),
    extras: ['trf-in', 'lit-sup'],
  },
  { name: 'empty-capacity', query: same('?ad=3') },
  {
    name: 'empty-category',
    query: { template: `?${STAY}&qty=2&cat=appartements`, site: `?${STAY}&qty=2&cat=studio` },
  },
];

const PATHS = {
  template: { fr: '/reservation/', en: '/en/reservation/' },
  site: { fr: '/reservation/', en: '/en/booking/' },
} as const;

/** Éléments qui ne font pas partie de la page photographiée (barre du bas : fixe). */
const COMMON_STYLE = '.reserve-bar, .to-top, .res-mbar { visibility: hidden !important; }';

async function openBooking(page: Page, path: string, extras: readonly string[]): Promise<void> {
  await page.goto(path, { waitUntil: 'load' });
  await page.waitForFunction(() => document.body.classList.contains('ready'));
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.addStyleTag({ content: COMMON_STYLE });
  // Site : disponibilités reçues (plus de « Vérification… » dans le compte).
  await page.waitForFunction(
    () => !/Vérification|Checking/.test(document.querySelector('.res-count')?.textContent ?? ''),
  );
  for (const code of extras) {
    await page.locator(`.svc[data-svc="${code}"]`).click();
  }
  if (extras.length) {
    // Site : devis reçu (estimation qui n'attend plus).
    await page.waitForFunction(
      () => !document.querySelector('.res-sum__total b[aria-busy="true"]'),
    );
  }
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
  // Fin des animations d'entrée de la liste et du fondu de la photo du récapitulatif.
  await page.waitForTimeout(900);
}

for (const lang of ['fr', 'en'] as const) {
  test.describe(`Booking (${lang})`, () => {
    for (const bookingCase of CASES) {
      test(bookingCase.name, async ({ page }, testInfo) => {
        test.setTimeout(90_000);
        const { source, viewport } = testInfo.project.metadata as {
          source: Source;
          viewport: ViewportName;
        };
        const path = PATHS[source][lang] + bookingCase.query[source];
        await openBooking(page, path, bookingCase.extras ?? []);
        await expect(page).toHaveScreenshot(`booking-${lang}-${viewport}-${bookingCase.name}.png`, {
          fullPage: true,
          timeout: 30_000,
        });
      });
    }
  });
}
