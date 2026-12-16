/**
 * Services facturés par jour (site seulement, API locale avec les données du seed) :
 * - champ « Jours » d'un service par jour coché (ici la voiture avec chauffeur, 25 000 FCFA / jour),
 *   prérempli avec le nombre de nuits, de 1 au nombre de nuits ; absent sans dates ;
 * - devis redemandé avec `{ code, days }` et estimation qui inclut le service (montants de l'API) ;
 * - « Voiture avec chauffeur · 2 jours » dans le récapitulatif, la vérification et Merci, en français
 *   et en anglais ; jours gardés au rechargement ;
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

test.describe('Services facturés par jour', () => {
  test('champ « Jours » prérempli avec les nuits, devis et estimation avec le service', async ({
    page,
  }) => {
    await open(page, `/reservation/?${STANDARD_3_NIGHTS}`);
    await settled(page);
    expect(await total(page)).toBe('397 500 FCFA');
    await expect(page.locator('.svc-days')).toHaveCount(0);

    let quote = nextQuote(page);
    await checkExtras(page, ['chauffeur']);
    expect(extrasOf(await quote)).toEqual([{ code: 'chauffeur', days: 3 }]);
    const field = page.locator('.svc-days[data-svc-days="chauffeur"]');
    await expect(field).toBeVisible();
    await expect(field.locator('label')).toContainText('Jours');
    const select = page.locator('#svcDays-chauffeur');
    await expect(select).toHaveValue('3');
    expect(await select.locator('option').allTextContents()).toEqual(['1', '2', '3']);
    expect(await total(page)).toBe('472 500 FCFA');
    expect(await summaryLines(page)).toEqual([
      'Voiture avec chauffeur · 3 jours : + 75 000 FCFA (3 × 25 000)',
    ]);

    quote = nextQuote(page);
    await select.selectOption('2');
    expect(extrasOf(await quote)).toEqual([{ code: 'chauffeur', days: 2 }]);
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
    await expect(page.locator('#svcDays-chauffeur')).toHaveValue('2');
    expect(await total(page)).toBe('482 500 FCFA');

    // Décoché : le champ disparaît ; recoché : de nouveau le nombre de nuits.
    await checkExtras(page, ['chauffeur']);
    await expect(page.locator('.svc-days')).toHaveCount(0);
    expect(await total(page)).toBe('432 500 FCFA');
    await checkExtras(page, ['chauffeur']);
    await expect(page.locator('#svcDays-chauffeur')).toHaveValue('3');
  });

  test('sans dates : pas de champ « Jours »', async ({ page }) => {
    await open(page, '/reservation/?room=chambre-standard');
    await checkExtras(page, ['chauffeur']);
    await expect(page.locator('.svc[data-svc="chauffeur"] input')).toBeChecked();
    await expect(page.locator('.svc-days')).toHaveCount(0);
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
    await page.locator('#svcDays-chauffeur').selectOption('2');
    expect(await total(page)).toBe('447 500 FCFA');
    await page.locator('.res-actions .btn').click();
    await expect(page).toHaveURL(/step=details/);
    await fillDetails(page);
    await page.locator('.res-actions .btn').click();
    await expect(page).toHaveURL(/step=review/);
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

  test('anglais : « Days », « Car with driver · 2 days »', async ({ page }) => {
    await open(page, `/en/booking/?${STANDARD_3_NIGHTS}`);
    await settled(page);
    await checkExtras(page, ['chauffeur']);
    await expect(page.locator('.svc-days label')).toContainText('Days');
    await page.locator('#svcDays-chauffeur').selectOption('2');
    expect(await total(page)).toBe('447,500 FCFA');
    expect(await summaryLines(page)).toEqual([
      'Car with driver · 2 days : + 50,000 FCFA (2 × 25,000)',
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
