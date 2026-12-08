/**
 * Captures pleine page, en français et en anglais, aux trois tailles d'écran, comparées au template :
 * accueil, Notre hôtel, Nos hébergements, les 8 fiches, Restaurant, Séminaires & Événements, pages
 * légales et confirmation.
 *
 * Pour comparer à l'identique :
 * - mouvements réduits (playwright.config.ts) : apparitions, logo et titres déjà en place ;
 * - images chargées tout de suite (`loading="lazy"` retiré) et attendues avant la capture ;
 * - éléments fixes masqués (barre « Réserver », bouton remonter), en-tête laissé en haut ;
 * - témoignages figés sur le premier (la rotation dépend du temps) ;
 * - fiches : les photos du template (bannière et galerie, écrites dans ses pages) sont remplacées par
 *   celles de l'API, avec le balisage du template : la comparaison porte sur la mise en page. Les
 *   écarts de données (photos, ordre) sont listés à part dans le compte rendu de la PR.
 */
import { Page, expect, test } from '@playwright/test';
import { API_URL, Source, ViewportName } from '../support/viewports';

interface PageCase {
  readonly name: string;
  readonly template: { readonly fr: string; readonly en: string };
  readonly site: { readonly fr: string; readonly en: string };
  /** Fiche d'un hébergement : slug, pour aligner les photos du template sur l'API. */
  readonly slug?: string;
}

const both = (fr: string, enSite: string) => ({
  template: { fr, en: `/en${fr}` },
  site: { fr, en: `/en${enSite}` },
});

const PAGES: readonly PageCase[] = [
  { name: 'home', ...both('/', '/') },
  { name: 'our-hotel', ...both('/notre-hotel/', '/our-hotel/') },
  { name: 'accommodations', ...both('/nos-hebergements/', '/accommodation/') },
  ...[
    'chambre-standard',
    'chambre-superieure',
    'chambre-deluxe',
    'suite-junior',
    'studio-ella',
    'studio-imran',
    'studio-sheeran',
    'studio-romy',
  ].map((slug) => ({
    name: `accommodation-${slug}`,
    slug,
    ...both(`/accommodation/${slug}/`, `/accommodation/${slug}/`),
  })),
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

/** Photo telle que l'API la renvoie. */
interface ApiPhoto {
  readonly path: string;
}

/**
 * Template : bannière et galerie d'une fiche refaites avec les photos de l'API (règles du site :
 * chambre, bannière = 1re photo de la galerie ; studio, la couverture), en clonant le 1er lien de la
 * galerie du template pour garder son balisage (classes, largeurs `--span` comme rysara-store.js).
 */
async function alignTemplatePhotos(page: Page, slug: string): Promise<void> {
  const response = await fetch(`${API_URL}/accommodations/${slug}`);
  expect(response.ok, `API ${API_URL} : hébergement ${slug}`).toBe(true);
  const data = (await response.json()) as {
    category: 'ROOM' | 'STUDIO';
    cover: ApiPhoto | null;
    gallery: ApiPhoto[];
  };
  const hero =
    data.category === 'ROOM' ? (data.gallery[0] ?? data.cover) : (data.cover ?? data.gallery[0]);
  const gallery = data.gallery.length ? data.gallery : data.cover ? [data.cover] : [];
  await page.evaluate(
    ({ heroPath, paths }) => {
      const heroImage = document.querySelector<HTMLImageElement>('img[data-ry-hero]');
      if (heroImage && heroPath) {
        heroImage.src = heroPath;
      }
      const grid = document.querySelector('.rg');
      const model = grid?.querySelector('a');
      if (!grid || !model) {
        return;
      }
      const spans = new Map<number, number>();
      for (let start = 5; start < paths.length; start += 4) {
        const row = Math.min(4, paths.length - start);
        for (let i = start; i < start + row; i++) {
          spans.set(i, 12 / row);
        }
      }
      const items = paths.map((path, index) => {
        const link = model.cloneNode(true) as HTMLAnchorElement;
        link.href = path;
        link.dataset['lb'] = String(index);
        link.classList.toggle('rg__item--big', index === 0);
        link.style.removeProperty('--span');
        const span = spans.get(index);
        if (span) {
          link.style.setProperty('--span', String(span));
        }
        link.querySelector('img')!.src = path;
        return link;
      });
      grid.replaceChildren(...items);
    },
    { heroPath: hero?.path ?? null, paths: gallery.map((photo) => photo.path) },
  );
}

async function openPage(
  page: Page,
  pageCase: PageCase,
  path: string,
  source: Source,
): Promise<void> {
  await page.goto(path, { waitUntil: 'load' });
  await page.waitForFunction(() => document.body.classList.contains('ready'));
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.addStyleTag({ content: COMMON_STYLE });
  if (source === 'template' && pageCase.slug) {
    await alignTemplatePhotos(page, pageCase.slug);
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
        await openPage(page, pageCase, pageCase[source][lang], source);
        await expect(page).toHaveScreenshot(`page-${lang}-${viewport}-${pageCase.name}.png`, {
          fullPage: true,
          timeout: 30_000,
        });
      });
    }
  });
}
