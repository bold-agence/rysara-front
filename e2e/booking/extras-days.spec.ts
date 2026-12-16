/**
 * Services facturés par jour et estimation (site seulement, API locale avec les données du seed) :
 * - sélecteur « − n jours + » d'un service par jour coché (ici la voiture avec chauffeur, 25 000 FCFA
 *   / jour), sous le prix dans la carte, prérempli avec le nombre de nuits, de 1 au nombre de nuits
 *   (boutons grisés aux limites, focus gardé), au clavier ; absent sans dates ;
 * - devis redemandé avec `{ code, days }` et estimation qui inclut le service (montants de l'API) ;
 * - « Voiture avec chauffeur · 2 jours » dans le récapitulatif, la vérification et Merci, en français
 *   et en anglais ; jours gardés au rechargement ;
 * - estimation de la vérification : le total seul, puis « Hébergement … · Services … » (montants
 *   accommodationAmount et extrasAmount de l'API : demande que rysara-api renvoie extrasAmount) ;
 * - libellé « Nombre » (« Quantity ») du nombre de chambres.
 * La demande est simulée dans le navigateur (`page.route`) : aucune réservation enregistrée.
 *
 * Lancement : `npm run build`, puis `npx playwright test --project=booking` (API_URL : API locale
 * lancée avec SITE_URL = adresse du site construit, base de vérification seulement).
 * Les dates sont fixes (2027) : à avancer quand elles seront passées.
 */
import { Page, Request, expect, test } from '@playwright/test';
import {
  checkExtras,
  fillDetails,
  open,
  plain,
  recapRows,
  recordQuotes,
  settled,
  simulateRequest,
  stay,
  total,
} from '../support/booking';

const STANDARD_3_NIGHTS = `${stay(3)}&room=chambre-standard`;

/** Prochain devis demandé par la page (POST /api/reservations/quote). */
const nextQuote = (page: Page) =>
  page.waitForRequest(
    (request) => request.method() === 'POST' && /\/api\/reservations\/quote$/.test(request.url()),
  );

const extrasOf = (request: Request) =>
  (request.postDataJSON() as { extras?: unknown[] }).extras ?? [];

/** Sélecteur des jours d'un service, et ses deux boutons. */
const stepper = (page: Page, code = 'chauffeur') => page.locator(`[data-svc-days="${code}"]`);
const less = (page: Page, code = 'chauffeur') => stepper(page, code).locator('button').first();
const more = (page: Page, code = 'chauffeur') => stepper(page, code).locator('button').last();
const count = (page: Page, code = 'chauffeur') => stepper(page, code).locator('.svc__count');

/** Ligne d'un service dans le récapitulatif (`nom : montant`). */
async function summaryLines(page: Page): Promise<string[]> {
  return page
    .locator('.res-sum__svc > div')
    .evaluateAll((rows) =>
      rows.map(
        (row) =>
          `${row.querySelector('dt')?.textContent ?? ''} : ${row.querySelector('dd')?.textContent ?? ''}`,
      ),
    )
    .then((rows) => rows.map(plain));
}

/** Estimation de la vérification : le total, puis le détail en dessous (ou null). */
async function reviewEstimate(page: Page): Promise<[string, string | null]> {
  const cell = page.locator('[data-step="4"] .recap > div').nth(1).locator('dd');
  const sub = cell.locator('.recap__sub');
  const subText = (await sub.count()) ? plain(await sub.textContent()) : null;
  const all = plain(await cell.textContent());
  return [subText ? plain(all.replace(subText, '')) : all, subText];
}

/** Séjour choisi, puis Coordonnées remplies : étape Vérification. */
async function toReview(page: Page): Promise<void> {
  await page.locator('.res-actions .btn').click();
  await expect(page).toHaveURL(/step=details/);
  await fillDetails(page);
  await page.locator('.res-actions .btn').click();
  await expect(page).toHaveURL(/step=review/);
}

test.describe('Services facturés par jour', () => {
  test('« − n jours + » prérempli avec les nuits, devis et estimation avec le service', async ({
    page,
  }) => {
    await open(page, `/reservation/?${STANDARD_3_NIGHTS}`);
    await settled(page);
    expect(await total(page)).toBe('397 500 FCFA');
    await expect(page.locator('.svc__days')).toHaveCount(0);

    let quote = nextQuote(page);
    await checkExtras(page, ['chauffeur']);
    expect(extrasOf(await quote)).toEqual([{ code: 'chauffeur', days: 3 }]);
    // Dans la carte du service, sous son prix.
    await expect(
      page.locator('.svc[data-svc="chauffeur"] .svc__side [data-svc-days]'),
    ).toBeVisible();
    await expect(count(page)).toHaveText('3 jours');
    await expect(more(page)).toHaveAttribute('aria-disabled', 'true');
    await expect(less(page)).not.toHaveAttribute('aria-disabled', 'true');
    expect(await total(page)).toBe('472 500 FCFA');
    expect(await summaryLines(page)).toEqual([
      'Voiture avec chauffeur · 3 jours : + 75 000 FCFA (3 × 25 000)',
    ]);

    quote = nextQuote(page);
    await less(page).click();
    expect(extrasOf(await quote)).toEqual([{ code: 'chauffeur', days: 2 }]);
    await expect(count(page)).toHaveText('2 jours');
    expect(await total(page)).toBe('447 500 FCFA');
    expect(await summaryLines(page)).toEqual([
      'Voiture avec chauffeur · 2 jours : + 50 000 FCFA (2 × 25 000)',
    ]);

    // Les autres services restent des codes seuls ; jours gardés au rechargement de l'onglet.
    quote = nextQuote(page);
    await checkExtras(page, ['trf-in']);
    expect(extrasOf(await quote)).toEqual(['trf-in', { code: 'chauffeur', days: 2 }]);
    await page.reload();
    await page.waitForFunction(() => document.body.classList.contains('ready'));
    await expect(count(page)).toHaveText('2 jours');
    expect(await total(page)).toBe('482 500 FCFA');

    // Décoché : le sélecteur disparaît ; recoché : de nouveau le nombre de nuits.
    await checkExtras(page, ['chauffeur']);
    await expect(page.locator('.svc__days')).toHaveCount(0);
    expect(await total(page)).toBe('432 500 FCFA');
    await checkExtras(page, ['chauffeur']);
    await expect(count(page)).toHaveText('3 jours');
  });

  test('limites et clavier : focus gardé sur un bouton grisé, valeur annoncée', async ({
    page,
  }) => {
    await open(page, `/reservation/?${stay(2)}&room=chambre-standard`);
    await settled(page);
    await checkExtras(page, ['chauffeur']);
    await expect(count(page)).toHaveText('2 jours');
    await expect(count(page)).toHaveAttribute('aria-live', 'polite');
    await expect(stepper(page)).toHaveAttribute('role', 'group');

    await less(page).focus();
    await page.keyboard.press('Enter');
    await expect(count(page)).toHaveText('1 jour');
    await expect(less(page)).toHaveAttribute('aria-disabled', 'true');
    await expect(less(page)).toBeFocused();
    // Grisé : sans effet.
    await page.keyboard.press('Enter');
    await expect(count(page)).toHaveText('1 jour');
    await page.keyboard.press('Tab');
    await expect(more(page)).toBeFocused();
    await page.keyboard.press('Space');
    await expect(count(page)).toHaveText('2 jours');
    await expect(more(page)).toHaveAttribute('aria-disabled', 'true');

    // Zones de toucher d'au moins 44 px.
    for (const button of [less(page), more(page)]) {
      const box = await button.boundingBox();
      expect(Math.round(box?.width ?? 0)).toBeGreaterThanOrEqual(44);
      expect(Math.round(box?.height ?? 0)).toBeGreaterThanOrEqual(44);
    }
  });

  test('sans dates : pas de sélecteur des jours', async ({ page }) => {
    await open(page, '/reservation/?room=chambre-standard');
    await checkExtras(page, ['chauffeur']);
    await expect(page.locator('.svc[data-svc="chauffeur"] input')).toBeChecked();
    await expect(page.locator('.svc__days')).toHaveCount(0);
    expect(await summaryLines(page)).toEqual(['Voiture avec chauffeur : 25 000 FCFA / jour']);
  });

  test('vérification et Merci : « Voiture avec chauffeur · 2 jours », jours envoyés', async ({
    page,
  }) => {
    const quote = recordQuotes(page);
    let body: Record<string, unknown> = {};
    await simulateRequest(page, async (route) => {
      body = route.request().postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        status: 201,
        json: { ...(await quote()), reference: 'RY-9101', status: 'PENDING' },
      });
    });
    await open(page, `/reservation/?${STANDARD_3_NIGHTS}`);
    await settled(page);
    await checkExtras(page, ['chauffeur']);
    await less(page).click();
    expect(await total(page)).toBe('447 500 FCFA');
    await toReview(page);
    expect(await recapRows(page, '[data-step="4"]')).toContain(
      'Services : Voiture avec chauffeur · 2 jours',
    );

    await page.locator('#rsSend').click();
    await expect(page).toHaveURL(/step=done/);
    expect(body['extras']).toEqual([{ code: 'chauffeur', days: 2 }]);
    expect(await recapRows(page, '.res-done')).toEqual([
      'Référence : RY-9101',
      'Estimation : 447 500 FCFA',
      'Services : Voiture avec chauffeur · 2 jours',
    ]);
    expect(await summaryLines(page)).toEqual([
      'Voiture avec chauffeur · 2 jours : + 50 000 FCFA (2 × 25 000)',
    ]);
  });

  test('anglais : « 2 days », « Car with driver · 2 days »', async ({ page }) => {
    await open(page, `/en/booking/?${STANDARD_3_NIGHTS}`);
    await settled(page);
    await checkExtras(page, ['chauffeur']);
    await less(page).click();
    await expect(count(page)).toHaveText('2 days');
    await expect(less(page)).toHaveAttribute('aria-label', 'One day less');
    expect(await total(page)).toBe('447,500 FCFA');
    expect(await summaryLines(page)).toEqual([
      'Car with driver · 2 days : + 50,000 FCFA (2 × 25,000)',
    ]);
  });
});

test.describe('Estimation de la vérification', () => {
  test('le total seul, puis « Hébergement … · Services … » (montants de l’API)', async ({
    page,
  }) => {
    // 2 chambres × 2 nuits × 132 500 = 530 000 ; voiture 1 jour = 25 000 ; total 555 000.
    await open(page, `/reservation/?${stay(2)}&qty=2&room=chambre-standard`);
    await settled(page);
    await checkExtras(page, ['chauffeur']);
    await less(page).click();
    expect(await total(page)).toBe('555 000 FCFA');
    await toReview(page);
    expect(await reviewEstimate(page)).toEqual([
      '555 000 FCFA',
      'Hébergement 530 000 · Services 25 000',
    ]);
  });

  test('sans service chiffré : le total seul, sans ligne en dessous', async ({ page }) => {
    await open(page, `/reservation/?${stay(2)}&qty=2&room=chambre-standard`);
    await settled(page);
    await checkExtras(page, ['pressing']);
    await toReview(page);
    expect(await reviewEstimate(page)).toEqual(['530 000 FCFA', null]);
  });

  test('anglais : « Accommodation … · Extras … »', async ({ page }) => {
    await open(page, `/en/booking/?${STANDARD_3_NIGHTS}`);
    await settled(page);
    await checkExtras(page, ['trf-in']);
    await toReview(page);
    expect(await reviewEstimate(page)).toEqual([
      '432,500 FCFA',
      'Accommodation 397,500 · Extras 35,000',
    ]);
  });

  test('sur devis : le texte d’avant', async ({ page }) => {
    await open(page, `/reservation/?${stay(32)}&room=studio-ella`);
    await settled(page);
    await checkExtras(page, ['trf-in']);
    await toReview(page);
    expect(await reviewEstimate(page)).toEqual([
      "Sur devis · Séjour de plus d'un mois · services compris",
      null,
    ]);
  });
});

test.describe('Libellé du nombre de chambres', () => {
  test('« Nombre » en français, « Quantity » en anglais', async ({ page }) => {
    await open(page, '/reservation/');
    await expect(page.locator('label[for="rsQty"]')).toHaveText('Nombre');
    await open(page, '/en/booking/');
    await expect(page.locator('label[for="rsQty"]')).toHaveText('Quantity');
  });
});
