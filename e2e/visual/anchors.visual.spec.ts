/**
 * Arrivée sur une section (adresse avec ancre), comparée au template aux trois tailles d'écran, en
 * français et en anglais : capture de l'écran (pas de la page entière) une fois le rideau levé.
 * La section doit être au même endroit que dans le template : sous l'en-tête fixe et, s'il y en a
 * une, sous la sous-navigation. Les parcours image par image (rideau, glissade, retour arrière,
 * rechargement) sont dans e2e/navigation/anchors.spec.ts.
 */
import { Page, expect, test } from '@playwright/test';
import { Source, ViewportName } from '../support/viewports';

interface AnchorPage {
  readonly name: string;
  readonly path: Record<Source, { readonly fr: string; readonly en: string }>;
}

const ANCHORS: readonly AnchorPage[] = [
  {
    name: 'our-hotel-histoire',
    path: {
      template: { fr: '/notre-hotel/#histoire', en: '/en/notre-hotel/#histoire' },
      site: { fr: '/notre-hotel/#histoire', en: '/en/our-hotel/#histoire' },
    },
  },
  {
    name: 'our-hotel-valeurs',
    path: {
      template: { fr: '/notre-hotel/#valeurs', en: '/en/notre-hotel/#valeurs' },
      site: { fr: '/notre-hotel/#valeurs', en: '/en/our-hotel/#valeurs' },
    },
  },
  {
    name: 'contact-faq',
    path: {
      template: { fr: '/contact/#faq', en: '/en/contact/#faq' },
      site: { fr: '/contact/#faq', en: '/en/contact/#faq' },
    },
  },
  {
    name: 'events-evenements',
    path: {
      template: { fr: '/seminaires/#evenements', en: '/en/seminaires/#evenements' },
      site: { fr: '/seminaires/#evenements', en: '/en/meetings-events/#evenements' },
    },
  },
];

/** Éléments fixes qui ne font pas partie de la comparaison. */
const HIDDEN = '.reserve-bar, .to-top { visibility: hidden !important; }';

async function arrive(page: Page, path: string): Promise<void> {
  await page.goto(path, { waitUntil: 'load' });
  await page.waitForFunction(() => document.body.classList.contains('ready'));
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.addStyleTag({ content: HIDDEN });
  // Images de l'écran chargées et décodées.
  await page.evaluate(async () => {
    const images = [...document.images].filter((image) => {
      const box = image.getBoundingClientRect();
      return box.bottom > 0 && box.top < innerHeight;
    });
    await Promise.all(
      images.map((image) => (image.decode ? image.decode().catch(() => undefined) : undefined)),
    );
  });
  // Le template saute à la section 60 ms après le lever du rideau.
  await page.waitForTimeout(700);
}

for (const lang of ['fr', 'en'] as const) {
  test.describe(`Arrivée sur une section (${lang})`, () => {
    for (const anchor of ANCHORS) {
      test(anchor.name, async ({ page }, testInfo) => {
        const { source, viewport } = testInfo.project.metadata as {
          source: Source;
          viewport: ViewportName;
        };
        await arrive(page, anchor.path[source][lang]);
        await expect(page).toHaveScreenshot(`anchor-${lang}-${viewport}-${anchor.name}.png`);
      });
    }
  });
}
