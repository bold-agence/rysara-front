/**
 * Flexibilité : le site s'adapte à toutes les largeurs d'écran (exigence permanente).
 *
 * - Balayage des largeurs de 320 à 1920 px tous les 40 px, plus 2560 px, sur chaque page : aucun
 *   élément ni texte ne sort de l'écran. Le template coupe tout débordement horizontal
 *   (`overflow-x: clip` sur html et body) : une barre de défilement n'apparaît donc jamais, et
 *   vérifier `scrollWidth` ne suffirait pas. Chaque élément visible et chaque texte est mesuré ;
 *   ce qui est dans un conteneur qui le coupe ou le fait défiler (carrousel, grille des forfaits,
 *   photos agrandies au survol) est laissé de côté.
 * - Zoom du navigateur à 200 % : la page se met en page comme sur un écran deux fois plus étroit
 *   (fenêtre de 1280 px → 640 px), largeurs couvertes par le balayage ; vérifié aussi avec une
 *   densité de pixels de 2.
 * - Téléphone en paysage, menu et panneau « Réserver » ouverts : même vérification.
 * - Page Réservation : sans dates, avec dates et un hébergement choisi (services, récapitulatif,
 *   barre du bas), et calendrier ouvert pendant tout le balayage ; étapes Coordonnées (champs
 *   signalés), Vérification et Merci, avec des coordonnées longues (envoi simulé, aucune demande).
 * - Page Contact : champs signalés avec des saisies longues, erreur de l'API, question « navette »
 *   ouverte et « Message reçu » (envoi simulé, aucun message).
 *
 * Lancement : `npm run flex` (construction SSR puis site sur le port 4000, API locale API_URL).
 * `FLEX_SOURCE=template npx playwright test --project=flex` passe les mêmes pages françaises sur le
 * template, pour savoir si un débordement vient de lui.
 */
import { Page, expect, test } from '@playwright/test';
import { GUEST, reachReview, recordQuotes, simulateRequest } from '../support/booking';

const SOURCE = process.env['FLEX_SOURCE'] === 'template' ? 'template' : 'site';

const SLUGS = [
  'chambre-standard',
  'chambre-superieure',
  'chambre-deluxe',
  'suite-junior',
  'studio-ella',
  'studio-imran',
  'studio-sheeran',
  'studio-romy',
];

/** Séjour d'exemple de la page Réservation (dates fixes, à avancer quand elles seront passées). */
const BOOKING_STAY = '?in=2027-03-10&out=2027-03-13&room=studio-ella';

/** Pages présentes dans le template et le site (chemins français identiques). */
const SHARED_PAGES = [
  '/',
  '/notre-hotel/',
  '/nos-hebergements/',
  ...SLUGS.map((slug) => `/accommodation/${slug}/`),
  '/restaurant/',
  '/seminaires/',
  '/contact/',
  '/mentions-legales/',
  '/conditions-generales/',
  '/politique-de-confidentialite/',
  '/reservation/',
  `/reservation/${BOOKING_STAY}`,
];

/** Pages du site seulement : anglais (textes plus longs ou plus courts) et page 404. */
const SITE_PAGES = [
  '/en/',
  '/en/our-hotel/',
  '/en/accommodation/',
  '/en/accommodation/chambre-deluxe/',
  '/en/accommodation/studio-imran/',
  '/en/restaurant/',
  '/en/meetings-events/',
  '/en/contact/',
  `/en/booking/${BOOKING_STAY}`,
  '/accommodation/hebergement-inconnu/',
];

const PAGES = SOURCE === 'template' ? SHARED_PAGES : [...SHARED_PAGES, ...SITE_PAGES];

const WIDTHS = [...Array.from({ length: 41 }, (_, index) => 320 + index * 40), 2560];

/** Téléphones et tablettes en paysage. */
const LANDSCAPES = [
  { width: 568, height: 320 },
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  { width: 932, height: 430 },
  { width: 1024, height: 768 },
];

/**
 * Éléments visibles et textes qui dépassent l'écran à gauche ou à droite, hors de tout conteneur
 * qui les coupe ou les fait défiler (html et body exceptés : ils coupent tout, c'est justement ce
 * qu'il faut voir). Renvoie une description courte de chacun.
 */
function overflowingElements(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const root = new Set<Element>([document.documentElement, document.body]);
    const clipped = (start: Element | null): boolean => {
      for (let node = start; node && !root.has(node); node = node.parentElement) {
        if (getComputedStyle(node).overflowX !== 'visible') {
          return true;
        }
      }
      return false;
    };
    const describe = (element: Element): string => {
      const id = element.id ? `#${element.id}` : '';
      const classes = Array.from(element.classList)
        .slice(0, 3)
        .map((name) => `.${name}`)
        .join('');
      return `${element.tagName.toLowerCase()}${id}${classes}`;
    };
    const found: string[] = [];
    const range = document.createRange();
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    );
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const isText = node.nodeType === Node.TEXT_NODE;
      const element = isText ? node.parentElement : (node as Element);
      if (!element || (isText && !node.textContent?.trim())) {
        continue;
      }
      if (isText) {
        range.selectNodeContents(node);
      }
      const rect = isText ? range.getBoundingClientRect() : element.getBoundingClientRect();
      if (rect.width <= 1 || (rect.left >= -1 && rect.right <= width + 1)) {
        continue;
      }
      if (
        !element.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ||
        clipped(isText ? element : element.parentElement)
      ) {
        continue;
      }
      const what = isText ? `texte « ${node.textContent!.trim().slice(0, 30)} » dans ` : '';
      found.push(
        `${what}${describe(element)} (${Math.round(rect.left)} → ${Math.round(rect.right)} px)`,
      );
    }
    return [...new Set(found)];
  });
}

/** Attend que la mise en page suive la nouvelle taille (deux images). */
async function settle(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

async function open(page: Page, path: string): Promise<void> {
  await page.goto(path, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
}

test.describe(`Flexibilité (${SOURCE})`, () => {
  for (const path of PAGES) {
    test(`aucun débordement de 320 à 2560 px : ${path}`, async ({ page }) => {
      await open(page, path);
      const problems: string[] = [];
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        await settle(page);
        for (const element of await overflowingElements(page)) {
          problems.push(`${width} px : ${element}`);
        }
      }
      expect(problems, problems.join('\n')).toEqual([]);
    });
  }

  test('calendrier de la page Réservation ouvert, de 320 à 2560 px', async ({ page }) => {
    await open(page, `/reservation/${BOOKING_STAY}`);
    await page.waitForFunction(() => document.body.classList.contains('ready'));
    await page.click('#rsInBtn');
    await expect(page.locator('#rsCal')).toBeVisible();
    const problems: string[] = [];
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await settle(page);
      for (const element of await overflowingElements(page)) {
        problems.push(`${width} px : ${element}`);
      }
    }
    expect(problems, problems.join('\n')).toEqual([]);
  });

  test('paysage (téléphones, tablette), menu et panneau « Réserver » ouverts', async ({ page }) => {
    test.skip(SOURCE === 'template', 'Comparaison du balayage seulement');
    const problems: string[] = [];
    for (const size of LANDSCAPES) {
      await page.setViewportSize(size);
      for (const path of [
        '/',
        '/nos-hebergements/',
        '/accommodation/studio-imran/',
        `/reservation/${BOOKING_STAY}`,
      ]) {
        await open(page, path);
        for (const element of await overflowingElements(page)) {
          problems.push(`${size.width}×${size.height} ${path} : ${element}`);
        }
      }
      await page.click('#menuBtn');
      await expect(page.locator('body')).toHaveClass(/menu-open/);
      await settle(page);
      for (const element of await overflowingElements(page)) {
        problems.push(`${size.width}×${size.height} menu : ${element}`);
      }
      await page.keyboard.press('Escape');
      await page.locator('[data-open-book]:visible').first().click();
      await expect(page.locator('body')).toHaveClass(/book-open/);
      await expect(page.locator('.bk-rooms ul.on button').first()).toBeVisible();
      await settle(page);
      for (const element of await overflowingElements(page)) {
        problems.push(`${size.width}×${size.height} panneau : ${element}`);
      }
      // Calendrier du panneau.
      await page.click('#bkInBtn');
      await expect(page.locator('#bkCal')).toBeVisible();
      await settle(page);
      for (const element of await overflowingElements(page)) {
        problems.push(`${size.width}×${size.height} calendrier du panneau : ${element}`);
      }
    }
    expect(problems, problems.join('\n')).toEqual([]);
  });
});

/** Coordonnées longues (inventées) : mots et adresse sans espace à couper. */
const LONG_GUEST = {
  ...GUEST,
  firstName: 'Marie-Charlotte-Évangéline',
  lastName: 'de La Tour-Ndiaye-Diallo-Sarr',
  email: 'marie-charlotte.evangeline.de-la-tour-ndiaye@sous-domaine.example.com',
  country: 'République démocratique du Congo',
  message: 'Anniversaire de mariage : chambre calme, '.repeat(6).trim(),
};

/** Balayage des largeurs : problèmes de débordement de l'état affiché. */
async function sweep(page: Page, label: string): Promise<string[]> {
  const problems: string[] = [];
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await settle(page);
    for (const element of await overflowingElements(page)) {
      problems.push(`${label}, ${width} px : ${element}`);
    }
  }
  return problems;
}

for (const lang of ['fr', 'en'] as const) {
  test(`réservation (${lang}) : Coordonnées, Vérification et Merci, de 320 à 2560 px`, async ({
    page,
  }) => {
    test.skip(SOURCE === 'template', 'États propres au site (envoi simulé)');
    test.setTimeout(120_000);
    const quote = recordQuotes(page);
    await simulateRequest(page, async (route) =>
      route.fulfill({
        status: 201,
        json: { ...(await quote()), reference: 'RY-123456', status: 'PENDING' },
      }),
    );
    await reachReview(page, { lang, guest: LONG_GUEST });
    const problems = await sweep(page, 'Vérification');

    await page.locator('[data-step="4"] .res-actions .link').click();
    await page.fill('#rsMail', 'adresse-sans-domaine');
    await page.locator('.res-actions .btn').click();
    await expect(page.locator('.rf.invalid')).toHaveCount(1);
    problems.push(...(await sweep(page, 'Coordonnées')));

    await page.fill('#rsMail', LONG_GUEST.email);
    await page.locator('.res-actions .btn').click();
    await page.locator('#rsSend').click();
    await expect(page.locator('#t5')).toBeVisible();
    problems.push(...(await sweep(page, 'Merci')));
    expect(problems, problems.join('\n')).toEqual([]);
  });
}

for (const lang of ['fr', 'en'] as const) {
  test(`contact (${lang}) : erreurs, FAQ ouverte et « Message reçu », de 320 à 2560 px`, async ({
    page,
  }) => {
    test.skip(SOURCE === 'template', 'États propres au site (envoi simulé)');
    test.setTimeout(120_000);
    let answer: 'field' | 'done' = 'field';
    await page.route(/\/api\/messages$/, (route) =>
      answer === 'field'
        ? route.fulfill({
            status: 400,
            json: { statusCode: 400, code: 'VALIDATION_FAILED', errors: { body: 'TOO_LONG' } },
          })
        : route.fulfill({ status: 201, json: { received: true } }),
    );
    await open(page, lang === 'fr' ? '/contact/' : '/en/contact/');
    await page.waitForFunction(() => document.body.classList.contains('ready'));
    // Formulaire hydraté (Angular retire alors l'attribut `ngh` du rendu serveur).
    await page.locator('#contactForm:not([ngh])').waitFor({ state: 'attached' });

    // Envoi du formulaire vide : tous les champs signalés.
    await page.locator('#contactForm [type=submit]').click();
    await expect(page.locator('#contactForm .rf.invalid')).toHaveCount(4);
    const problems = await sweep(page, 'champs à compléter');

    // Saisies longues, message refusé par l'API.
    await page.fill('#cName', `${LONG_GUEST.firstName} ${LONG_GUEST.lastName}`);
    await page.fill('#cMail', LONG_GUEST.email);
    await page.fill('#cTel', GUEST.phone);
    await page.selectOption('#cSubject', 'EVENT');
    await page.fill('#cMsg', LONG_GUEST.message);
    await page.locator('#contactForm [type=submit]').click();
    await expect(page.locator('#cMsg')).toHaveAttribute('aria-invalid', 'true');
    problems.push(...(await sweep(page, 'message refusé')));

    // Question « navette » ouverte (réponse la plus longue).
    await page.locator('.faq__item').nth(6).locator('summary').click();
    problems.push(...(await sweep(page, 'FAQ ouverte')));

    answer = 'done';
    await page.locator('#contactForm [type=submit]').click();
    await expect(page.locator('#cDone')).toBeVisible();
    problems.push(...(await sweep(page, 'Message reçu')));
    expect(problems, problems.join('\n')).toEqual([]);
  });
}

test.describe('Zoom 200 %', () => {
  test.use({ viewport: { width: 640, height: 450 }, deviceScaleFactor: 2 });

  test('fenêtre de 1280 px zoomée à 200 % : accueil, Nos hébergements, une fiche, Réservation', async ({
    page,
  }) => {
    test.skip(SOURCE === 'template', 'Comparaison du balayage seulement');
    const problems: string[] = [];
    for (const path of [
      '/',
      '/nos-hebergements/',
      '/accommodation/chambre-deluxe/',
      `/reservation/${BOOKING_STAY}`,
    ]) {
      await open(page, path);
      for (const element of await overflowingElements(page)) {
        problems.push(`${path} : ${element}`);
      }
    }
    expect(problems, problems.join('\n')).toEqual([]);
  });
});
