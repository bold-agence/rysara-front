/**
 * Parcours de réservation, étape Séjour (site seulement, API locale avec les données du seed) :
 * - les trois entrées (barre de l'accueil, panneau « Réserver », bouton d'une fiche) ;
 * - hébergement inconnu dans l'adresse ;
 * - montants : ceux de l'API (exemples chiffrés de l'API pour le devis) ;
 * - adresse et sessionStorage : retour arrière, rechargement, lien partagé ;
 * - tri par prix sans dates ; cartes redessinées après un tri ; studios masqués sans dates pour
 *   plusieurs chambres ; « + services » sans dates ; « Continuer » sans dates ou sans hébergement ;
 *   barre du bas ;
 * - « Plus que n chambres », complet, disponibilités en échec, devis refusé (429) ou réseau coupé :
 *   réponses de l'API modifiées ou simulées dans le navigateur (`page.route`), sans toucher la base.
 *
 * Lancement : `npm run build`, puis `npx playwright test --project=booking` (API_URL : API locale
 * lancée avec SITE_URL=http://localhost:4000, base de vérification seulement).
 * Les dates sont fixes (2027) : à avancer quand elles seront passées.
 */
import { Page, Route, expect, test } from '@playwright/test';

const CHECK_IN = '2027-03-10';
const stay = (nights: number) => {
  const out = new Date(`${CHECK_IN}T12:00:00Z`);
  out.setUTCDate(out.getUTCDate() + nights);
  return `in=${CHECK_IN}&out=${out.toISOString().slice(0, 10)}`;
};

/** Texte aux espaces réduits (\s couvre aussi les espaces fines et insécables). */
const plain = (text: string | null) => (text ?? '').replace(/\s+/g, ' ').trim();

async function open(page: Page, path: string): Promise<void> {
  await page.goto(path, { waitUntil: 'load' });
  await page.waitForFunction(() => document.body.classList.contains('ready'));
}

/** Attend la fin des appels (plus de « Vérification… », estimation à jour). */
async function settled(page: Page): Promise<void> {
  await expect(page.locator('.res-count')).not.toContainText(/Vérification|Checking/);
  await expect(page.locator('.res-sum__total b[aria-busy="true"]')).toHaveCount(0);
}

async function total(page: Page): Promise<string> {
  await settled(page);
  return plain(await page.locator('.res-sum__total b').textContent());
}

async function checkExtras(page: Page, codes: readonly string[]): Promise<void> {
  for (const code of codes) {
    await page.locator(`.svc[data-svc="${code}"]`).click();
  }
}

const cardSlugs = (page: Page) =>
  page
    .locator('.res-rooms .rroom')
    .evaluateAll((cards) => cards.map((card) => card.getAttribute('data-slug')));

test.describe('Entrées', () => {
  test('barre de l’accueil : chambres et adultes dans l’adresse', async ({ page }) => {
    await open(page, '/');
    await page.selectOption('#qbQty', '2');
    await page.selectOption('#qbAd', '3');
    await page.locator('.qbook__go').click();
    await expect(page).toHaveURL(/\/reservation\/\?qty=2&ad=3$/);
    await page.waitForFunction(() => document.body.classList.contains('ready'));
    await expect(page.locator('#rsQty')).toHaveValue('2');
    await expect(page.locator('#rsAd')).toHaveValue('3');
  });

  test('panneau « Réserver » : dates, type et hébergement', async ({ page }) => {
    await open(page, '/nos-hebergements/');
    await page.locator('[data-open-book]:visible').first().click();
    await expect(page.locator('body')).toHaveClass(/book-open/);
    await page.click('#bkInBtn');
    const calendar = page.locator('#bkCal');
    await expect(calendar).toBeVisible();
    await calendar.locator('.cal__next').click();
    await calendar.locator('.cal__next').click();
    // Deux mois après le mois en cours (jour de Dakar = UTC).
    const now = new Date();
    const prefix = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 2, 1))
      .toISOString()
      .slice(0, 8);
    await calendar.locator(`.cal__d[data-d="${prefix}10"]`).click();
    await calendar.locator(`.cal__d[data-d="${prefix}13"]`).click();
    await expect(page.locator('#bkOutVal')).not.toHaveClass(/is-empty/);
    await page.selectOption('#bkType', 'STUDIO');
    await page.selectOption('#bkRoom', 'studio-romy');
    await page.locator('#bookForm button[type="submit"]').click();
    await expect(page).toHaveURL(
      new RegExp(`/reservation/\\?in=${prefix}10&out=${prefix}13&cat=studio&room=studio-romy`),
    );
    await page.waitForFunction(() => document.body.classList.contains('ready'));
    await expect(page.locator('body')).not.toHaveClass(/book-open/);
    await expect(page.locator('.rroom[data-slug="studio-romy"]')).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(page.locator('.res-tabs [aria-selected="true"]')).toContainText('Appartements');
  });

  test('fiche : « Réserver » choisit l’hébergement', async ({ page }) => {
    await open(page, '/accommodation/suite-junior/');
    await page.locator('.room-card__btn').click();
    await expect(page).toHaveURL(/\/reservation\/\?room=suite-junior$/);
    await page.waitForFunction(() => document.body.classList.contains('ready'));
    await expect(page.locator('.rroom[data-slug="suite-junior"]')).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(page.locator('.res-sum__name')).toHaveText('Suite Junior');
    // Sans dates : prix « dès » du catalogue.
    await expect(page.locator('.res-sum__total b')).toHaveText(/dès 160\s000\sFCFA/);
  });

  test('hébergement inconnu dans l’adresse : ignoré, visiteur prévenu', async ({ page }) => {
    await open(page, '/reservation/?room=hebergement-inconnu');
    await expect(page.locator('.res-error')).toContainText("n'est plus proposé");
    await expect(page.locator('.rroom[aria-checked="true"]')).toHaveCount(0);
    await expect(page).toHaveURL(/\/reservation\/$/);
  });
});

test.describe('Montants de l’API', () => {
  const cases = [
    {
      name: 'Chambre Standard, 3 nuits, 4 services',
      query: `${stay(3)}&room=chambre-standard`,
      extras: ['trf-in', 'lit-sup', 'chauffeur', 'pressing'],
      total: '507 500 FCFA',
    },
    {
      name: 'Chambre Standard ×2, 3 nuits',
      query: `${stay(3)}&qty=2&room=chambre-standard`,
      extras: ['trf-in', 'lit-sup'],
      total: '905 000 FCFA',
    },
    {
      name: 'Studio Ella, 5 nuits (forfait 1 semaine)',
      query: `${stay(5)}&room=studio-ella`,
      extras: ['trf-in', 'lit-sup'],
      total: '700 000 FCFA',
    },
    {
      name: 'Studio Ella, 10 nuits',
      query: `${stay(10)}&room=studio-ella`,
      extras: ['lit-sup', 'chauffeur'],
      total: '1 250 000 FCFA',
    },
    {
      name: 'Studio Ella, 31 nuits',
      query: `${stay(31)}&room=studio-ella`,
      extras: ['trf-in', 'pressing'],
      total: '1 635 000 FCFA',
    },
    {
      name: 'Studio Ella, 32 nuits',
      query: `${stay(32)}&room=studio-ella`,
      extras: [],
      total: 'Sur devis',
    },
  ];
  for (const item of cases) {
    test(item.name, async ({ page }) => {
      await open(page, `/reservation/?${item.query}`);
      await settled(page);
      await checkExtras(page, item.extras);
      expect(await total(page)).toBe(item.total);
    });
  }

  test('carte d’un studio réservé moins d’une semaine : forfait et minimum', async ({ page }) => {
    await open(page, `/reservation/?${stay(5)}&cat=studio`);
    await settled(page);
    const card = page.locator('.rroom[data-slug="studio-ella"]');
    await expect(card.locator('.rroom__price b')).toHaveText(/540\s000\sFCFA/);
    await expect(card.locator('.rroom__price small')).toContainText('Forfait 1 semaine');
    await expect(card.locator('.rroom__min')).toHaveText('7 nuits minimum');
  });

  test('anglais : textes et montants', async ({ page }) => {
    await open(page, `/en/booking/?${stay(3)}&room=chambre-standard`);
    await settled(page);
    expect(await total(page)).toBe('397,500 FCFA');
    await expect(page.locator('.res-count__main')).toHaveText('8 accommodations available');
  });
});

test.describe('Adresse et sessionStorage', () => {
  test('« Continuer », retour arrière, rechargement, lien partagé', async ({ page, browser }) => {
    const path = `/reservation/?${stay(3)}&room=chambre-deluxe`;
    await open(page, path);
    await settled(page);
    await checkExtras(page, ['trf-in']);
    expect(await total(page)).toBe('492 500 FCFA');

    await page.locator('.res-actions .btn').click();
    await expect(page).toHaveURL(/step=details/);
    await expect(page.locator('#t3')).toBeFocused();
    await expect(page.locator('#steps button').nth(1)).toHaveAttribute('aria-current', 'step');

    await page.goBack();
    await expect(page).not.toHaveURL(/step=/);
    await expect(page.locator('#t1')).toBeVisible();
    await expect(page.locator('.svc[data-svc="trf-in"] input')).toBeChecked();
    // L'étape déjà atteinte reste accessible par son bouton.
    await expect(page.locator('#steps button').nth(1)).toBeEnabled();

    await page.reload();
    await page.waitForFunction(() => document.body.classList.contains('ready'));
    await expect(page.locator('.svc[data-svc="trf-in"] input')).toBeChecked();
    expect(await total(page)).toBe('492 500 FCFA');

    // Lien partagé (autre onglet, sessionStorage vide) : la recherche, pas les services.
    const other = await browser.newPage();
    await open(other, path);
    await settled(other);
    await expect(other.locator('.rroom[data-slug="chambre-deluxe"]')).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(other.locator('.svc[data-svc="trf-in"] input')).not.toBeChecked();
    expect(await total(other)).toBe('457 500 FCFA');
    await other.close();
  });

  test('adresse nue (menu « Réserver ») : la recherche gardée de l’onglet revient', async ({
    page,
  }) => {
    await open(page, `/reservation/?${stay(3)}&ad=1&room=chambre-superieure`);
    await settled(page);
    await open(page, '/reservation/');
    await expect(page).toHaveURL(new RegExp(`${stay(3)}&ad=1&room=chambre-superieure`));
    await expect(page.locator('#rsAd')).toHaveValue('1');
  });

  test('filtres : l’adresse est remplacée, sans nouvelle entrée d’historique', async ({ page }) => {
    await open(page, '/nos-hebergements/');
    await open(page, '/reservation/');
    await page.selectOption('#rsAd', '1');
    await page.selectOption('#rsCh', '1');
    await expect(page).toHaveURL(/\/reservation\/\?ad=1&ch=1$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/nos-hebergements\/$/);
  });
});

test.describe('Étape Séjour', () => {
  test('tri par prix : désactivé sans dates, puis par montant', async ({ page }) => {
    await open(page, '/reservation/');
    await expect(page.locator('#rsSort option[value="asc"]')).toBeDisabled();
    await expect(page.locator('#rsSort optgroup')).toHaveAttribute(
      'label',
      'Choisissez vos dates pour trier par prix',
    );
    await open(page, `/reservation/?${stay(3)}`);
    await settled(page);
    await expect(page.locator('#rsSort option[value="asc"]')).toBeEnabled();
    await page.selectOption('#rsSort', 'desc');
    expect(await cardSlugs(page)).toEqual([
      'studio-imran',
      'studio-romy',
      'studio-ella',
      'studio-sheeran',
    ]);
    await page.selectOption('#rsSort', 'asc');
    expect(await cardSlugs(page)).toEqual([
      'chambre-standard',
      'chambre-superieure',
      'chambre-deluxe',
      'suite-junior',
    ]);
  });

  test('tri : les cartes sont redessinées (animation d’entrée), pas au choix d’une carte', async ({
    page,
  }) => {
    // Animations actives pour ce test (la configuration les réduit pour les captures).
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await open(page, `/reservation/?${stay(3)}`);
    await settled(page);
    const mark = () =>
      page.locator('.res-rooms .rroom').evaluateAll((cards) => {
        cards.forEach((card) => card.setAttribute('data-old', ''));
      });
    const marked = page.locator('.res-rooms .rroom[data-old]');
    await mark();
    await page.selectOption('#rsSort', 'm2');
    await expect(marked).toHaveCount(0);
    expect(
      await page
        .locator('.res-rooms .rroom')
        .first()
        .evaluate((card) => card.getAnimations().map((a) => (a as CSSAnimation).animationName)),
    ).toEqual([expect.stringContaining('rowIn')]);
    await mark();
    await page.locator('.res-rooms .rroom').nth(1).click();
    await expect(page.locator('.res-rooms .rroom').nth(1)).toHaveAttribute('aria-checked', 'true');
    await expect(marked).toHaveCount(4);
  });

  test('sans dates, plusieurs chambres : studios masqués et comptés', async ({ page }) => {
    await open(page, '/reservation/?qty=2');
    await expect(page.locator('.res-count__sub')).toContainText(
      'masqués : 4 indisponibles à ces dates',
    );
    expect(await cardSlugs(page)).toEqual([
      'chambre-standard',
      'chambre-superieure',
      'chambre-deluxe',
      'suite-junior',
    ]);
    await expect(page.locator('.res-pages')).toHaveCount(0);
    await page.selectOption('#rsQty', '1');
    await expect(page.locator('.res-count__sub')).not.toContainText('masqués');
    await expect(page.locator('.res-pages')).toBeVisible();
  });

  test('sans dates : « + services » au total dès qu’un service chiffré est coché', async ({
    page,
  }) => {
    await open(page, '/reservation/?room=chambre-standard');
    const totalText = page.locator('.res-sum__total b');
    await expect(totalText).toHaveText(/^dès .*FCFA$/);
    await checkExtras(page, ['trf-in']);
    await expect(totalText).toHaveText(/^dès .*FCFA \+ services$/);
    await expect(page.locator('.res-mbar__main')).toHaveText(/\+ services$/);
    await checkExtras(page, ['trf-in']);
    await expect(totalText).toHaveText(/^dès .*FCFA$/);
  });

  test('« Continuer » sans dates, puis sans hébergement', async ({ page }) => {
    await open(page, '/reservation/');
    await page.locator('.res-actions .btn').click();
    await expect(page.locator('.res-error')).toHaveText(
      "Choisissez vos dates d'arrivée et de départ.",
    );
    await expect(page.locator('#rsCal')).toBeVisible();
    await expect(page.locator('#rsInBtn')).toHaveClass(/invalid/);

    await open(page, `/reservation/?${stay(3)}`);
    await settled(page);
    await page.locator('.res-actions .btn').click();
    await expect(page.locator('.res-error')).toHaveText('Choisissez un hébergement dans la liste.');
    await expect(page.locator('.res-rooms')).toHaveClass(/is-alert/);
  });

  test('liste : groupe radio au clavier', async ({ page }) => {
    await open(page, `/reservation/?${stay(3)}&room=chambre-superieure`);
    await settled(page);
    const chosen = page.locator('.rroom[data-slug="chambre-superieure"]');
    await expect(chosen).toHaveAttribute('tabindex', '0');
    await expect(page.locator('.rroom[tabindex="0"]')).toHaveCount(1);
    await chosen.focus();
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('.rroom[data-slug="chambre-deluxe"]')).toBeFocused();
    await expect(page).toHaveURL(/room=chambre-deluxe/);
    await page.keyboard.press('Home');
    await expect(page.locator('.rroom[data-slug="chambre-standard"]')).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  test('trop de personnes, puis « Revenir à 2 adultes »', async ({ page }) => {
    await open(page, '/reservation/?ad=3');
    await expect(page.locator('.res-empty__t')).toHaveText('Aucun hébergement pour 3 adultes');
    await page.locator('.res-empty .btn').click();
    await expect(page.locator('#rsAd')).toHaveValue('2');
    await expect(page.locator('.res-rooms .rroom')).toHaveCount(4);
  });

  test('barre du bas sur téléphone', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await open(page, `/reservation/?${stay(3)}&room=chambre-standard`);
    await settled(page);
    const bar = page.locator('.res-mbar');
    await expect(bar).toBeVisible();
    await expect(bar.locator('.res-mbar__txt .label')).toHaveText('Chambre Standard · 3 nuits');
    await expect(bar.locator('.res-mbar__main')).toHaveText(/397\s500\sFCFA/);
    await bar.locator('.btn').click();
    await expect(page).toHaveURL(/step=details/);
  });
});

test.describe('Disponibilités et devis : réponses particulières', () => {
  /** Modifie la réponse réelle des disponibilités. */
  async function editAvailability(
    page: Page,
    edit: (entry: Record<string, unknown>) => Record<string, unknown>,
  ): Promise<void> {
    await page.route('**/api/availability?*', async (route: Route) => {
      const response = await route.fetch();
      const list = (await response.json()) as Record<string, unknown>[];
      await route.fulfill({ response, json: list.map(edit) });
    });
  }

  test('« Plus que 2 chambres » (chambres seulement)', async ({ page }) => {
    await editAvailability(page, (entry) =>
      ['chambre-superieure', 'studio-ella'].includes(entry['slug'] as string)
        ? { ...entry, freeRooms: entry['slug'] === 'studio-ella' ? 1 : 2 }
        : entry,
    );
    await open(page, `/reservation/?${stay(3)}`);
    await settled(page);
    await expect(page.locator('.rroom__left')).toHaveCount(1);
    await expect(page.locator('.rroom[data-slug="chambre-superieure"] .rroom__left')).toHaveText(
      'Plus que 2 chambres à ces dates',
    );
  });

  test('complet à ces dates', async ({ page }) => {
    await editAvailability(page, (entry) => ({ ...entry, available: false, freeRooms: 0 }));
    await open(page, `/reservation/?${stay(3)}&room=chambre-standard`);
    await settled(page);
    await expect(page.locator('.res-empty__t')).toHaveText('Complet à ces dates');
    await expect(page.locator('.res-count__sub')).toContainText('masqués : 8 indisponibles');
    // L'hébergement choisi ne convient plus : il est retiré, le visiteur prévenu.
    await expect(page.locator('.res-error')).toContainText('ne convient plus');
  });

  test('disponibilités en échec, puis « Réessayer »', async ({ page }) => {
    let fail = true;
    await page.route('**/api/availability?*', (route) =>
      fail ? route.fulfill({ status: 500, json: { code: 'INTERNAL_ERROR' } }) : route.fallback(),
    );
    await open(page, `/reservation/?${stay(3)}&room=chambre-standard`);
    await expect(page.locator('.res-empty__t')).toHaveText('Disponibilités non vérifiées');
    await expect(page.locator('.res-rooms .rroom')).toHaveCount(0);
    await page.locator('.res-actions .btn').click();
    await expect(page.locator('.res-error')).toContainText("n'ont pas pu être vérifiées");
    fail = false;
    await page.locator('.res-empty .btn').click();
    await settled(page);
    await expect(page.locator('.res-rooms .rroom')).toHaveCount(4);
    expect(await total(page)).toBe('397 500 FCFA');
  });

  for (const failure of ['429', 'network'] as const) {
    test(`devis refusé (${failure})`, async ({ page }) => {
      await page.route('**/api/reservations/quote', (route) =>
        failure === '429'
          ? route.fulfill({
              status: 429,
              json: { statusCode: 429, code: 'TOO_MANY_REQUESTS', message: 'Too many requests' },
            })
          : route.abort('internetdisconnected'),
      );
      await open(page, `/reservation/?${stay(3)}&room=chambre-standard`);
      await settled(page);
      await checkExtras(page, ['trf-in']);
      await expect(page.locator('.res-error')).toHaveText(
        "L'estimation n'a pas pu être calculée pour le moment. Vous pourrez tout de même envoyer votre demande.",
      );
      expect(await total(page)).toBe('–');
    });
  }
});
