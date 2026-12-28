/**
 * Parcours de réservation, étapes Coordonnées, Vérification et Merci (site seulement, API locale
 * avec les données du seed, base de vérification seulement) :
 * - une seule vraie demande par passage (POST /api/reservations, coordonnées inventées) : Merci
 *   avec la référence RY-… et le montant renvoyés par l'API, un seul envoi malgré le double clic,
 *   rechargement de Merci, retour arrière ;
 * - champs à compléter ou mal formés, conditions générales (liens ouverts dans un nouvel onglet) ;
 * - réponses simulées dans le navigateur (`page.route`) : 409, 404, 400 par champ ou sur les dates,
 *   429, 503, réseau coupé, délai dépassé (horloge simulée, aucune attente réelle), champ piège,
 *   envoi en cours, anglais.
 *
 * Lancement : `npm run build`, puis `npx playwright test --project=booking` (API_URL : API locale
 * lancée avec SITE_URL=http://localhost:4000). Limite de l'API : 3 demandes par minute et par
 * adresse IP ; un passage n'en fait qu'une.
 */
import { Route, expect, test } from '@playwright/test';
import {
  GUEST,
  open,
  reachReview,
  plain,
  recapRows,
  recordQuotes,
  recordRequests,
  settled,
  simulateRequest,
  stay,
} from '../support/booking';
import { apiSettings } from '../support/hotel-info';

const UNCERTAIN = 'votre demande est peut-être partie';

/** Erreur de l'API au format de rysara-api. */
function apiError(status: number, code: string, extra: Record<string, unknown> = {}) {
  return (route: Route) =>
    route.fulfill({ status, json: { statusCode: status, code, message: code, ...extra } });
}

test.describe('Demande réelle', () => {
  // Pas de seconde tentative : elle enverrait une deuxième vraie demande.
  test.describe.configure({ retries: 0 });

  test('envoi, Merci avec la référence et le montant de l’API, rechargement, retour', async ({
    page,
    context,
  }) => {
    const sent = recordRequests(page);
    const estimate = await reachReview(page);
    expect(await recapRows(page, '[data-step="4"]')).toEqual([
      'Hébergement : Chambre Standard',
      expect.stringMatching(new RegExp(`^Estimation : ${estimate}`)),
      'Arrivée : mer. 10 mars 2027',
      'Départ : sam. 13 mars 2027',
      'Invités : 2 adultes',
      `Heure d'arrivée : ${GUEST.arrivalTime}`,
      'Services : Transfert aéroport → hôtel',
      `Nom : ${GUEST.firstName} ${GUEST.lastName}`,
      `Téléphone : ${GUEST.phone}`,
      `E-mail : ${GUEST.email}`,
      `Pays : ${GUEST.country}`,
      `Demandes particulières : ${GUEST.message}`,
    ]);

    const answer = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' && /\/api\/reservations$/.test(response.url()),
    );
    await page.locator('#rsSend').dblclick();
    const response = await answer;
    expect(response.status()).toBe(201);
    const result = (await response.json()) as { reference: string; amount: number };
    expect(result.reference).toMatch(/^RY-\d{4,}$/);

    const body = response.request().postDataJSON() as Record<string, unknown>;
    expect(body).toMatchObject({
      accommodation: 'chambre-standard',
      checkIn: '2027-03-10',
      checkOut: '2027-03-13',
      extras: ['trf-in'],
      firstName: GUEST.firstName,
      email: GUEST.email,
      arrivalTime: GUEST.arrivalTime,
      language: 'fr',
    });
    expect(body).not.toHaveProperty('website');

    await expect(page).toHaveURL(/step=done/);
    await expect(page.locator('#t5')).toHaveText(`Merci, ${GUEST.firstName}`);
    await expect(page.locator('#t5')).toBeFocused();
    expect(await recapRows(page, '.res-done')).toEqual([
      `Référence : ${result.reference}`,
      `Estimation : ${estimate}`,
      'Services : Transfert aéroport → hôtel',
    ]);
    expect(sent).toHaveLength(1);
    // « Pour toute question » : téléphone et e-mail lus dans l'API (GET /api/settings).
    const settings = await apiSettings();
    expect(plain(await page.locator('.res-done > .body').first().textContent())).toContain(
      `Pour toute question : ${settings.phone} · ${settings.email}`,
    );

    // Aucune coordonnée gardée dans l'onglet.
    const saved = await page.evaluate(() => JSON.stringify({ ...sessionStorage }));
    for (const value of [GUEST.email, GUEST.phone, GUEST.lastName]) {
      expect(saved).not.toContain(value);
    }

    await page.reload();
    await page.waitForFunction(() => document.body.classList.contains('ready'));
    await expect(page.locator('#t5')).toHaveText(`Merci, ${GUEST.firstName}`);
    expect(await recapRows(page, '.res-done')).toContain(`Référence : ${result.reference}`);

    // Retour arrière depuis Merci : la demande est oubliée, une nouvelle demande repart des
    // coordonnées (vides).
    await page.goBack();
    await expect(page.locator('#t3')).toBeVisible();
    await expect(page.locator('#rsFirst')).toHaveValue('');
    await expect(page.locator('#rsCgv')).not.toBeChecked();
    expect(sent).toHaveLength(1);
    expect(context.pages()).toHaveLength(1);
  });
});

test.describe('Coordonnées', () => {
  test('champs obligatoires, e-mail et téléphone, conditions générales', async ({ page }) => {
    await open(page, `/reservation/?${stay(3)}&room=chambre-standard`);
    await settled(page);
    const next = page.locator('.res-actions .btn');
    await next.click();
    await expect(page.locator('#t3')).toBeFocused();

    await next.click();
    await expect(page.locator('#rsErr3')).toHaveText('Merci de compléter les champs indiqués.');
    await expect(page.locator('.rf.invalid')).toHaveCount(4);
    await expect(page.locator('#rsFirst')).toBeFocused();
    await expect(page.locator('#rsFirst')).toHaveAttribute('aria-invalid', 'true');

    await page.fill('#rsFirst', GUEST.firstName);
    await page.fill('#rsLast', GUEST.lastName);
    await page.fill('#rsMail', 'awa.essai@example');
    await page.fill('#rsTel', 'abc');
    await next.click();
    await expect(page.locator('#rsErr3')).toHaveText('Adresse e-mail invalide.');
    await expect(page.locator('#rsMail')).toBeFocused();
    await page.fill('#rsMail', GUEST.email);
    await next.click();
    await expect(page.locator('#rsErr3')).toContainText('Numéro de téléphone invalide');
    await expect(page.locator('#rsTel')).toBeFocused();
    await page.fill('#rsTel', GUEST.phone);

    await next.click();
    await expect(page.locator('#rsErr3')).toHaveText("Merci d'accepter les conditions générales.");
    await expect(page.locator('#rsCgv')).toBeFocused();

    // Conditions générales et confidentialité : nouvel onglet, la saisie reste en place.
    for (const [index, path] of [
      [0, '/conditions-generales/'],
      [1, '/politique-de-confidentialite/'],
    ] as const) {
      const [tab] = await Promise.all([
        page.context().waitForEvent('page'),
        page.locator('.rcheck a').nth(index).click(),
      ]);
      await tab.waitForLoadState();
      expect(new URL(tab.url()).pathname).toBe(path);
      await tab.close();
    }
    await expect(page).toHaveURL(/step=details/);
    await expect(page.locator('#rsFirst')).toHaveValue(GUEST.firstName);

    await page.check('#rsCgv');
    await next.click();
    await expect(page).toHaveURL(/step=review/);
    expect(await recapRows(page, '[data-step="4"]')).toContain('Pays : –');
    expect(await recapRows(page, '[data-step="4"]')).toContain("Heure d'arrivée : Non précisée");
  });

  test('étape Vérification sans coordonnées dans l’adresse : retour aux coordonnées', async ({
    page,
  }) => {
    await open(page, `/reservation/?${stay(3)}&room=chambre-standard&step=review`);
    await expect(page.locator('#t3')).toBeVisible();
    await expect(page).toHaveURL(/step=details/);
  });
});

test.describe('Envoi : réponses simulées', () => {
  test('envoi en cours : bouton désactivé, un seul envoi, puis Merci', async ({ page }) => {
    const sent = recordRequests(page);
    const quote = recordQuotes(page);
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await simulateRequest(page, async (route) => {
      await held;
      await route.fulfill({
        status: 201,
        json: { ...(await quote()), reference: 'RY-9001', status: 'PENDING' },
      });
    });
    const estimate = await reachReview(page);

    const send = page.locator('#rsSend');
    await send.click();
    await expect(send).toBeDisabled();
    await expect(send).toHaveText('Envoi…');
    await expect(send).toHaveAttribute('aria-busy', 'true');
    await expect(page.locator('[data-step="4"] .res-actions .link')).toBeDisabled();
    await send.click({ force: true });
    release();

    await expect(page).toHaveURL(/step=done/);
    expect(await recapRows(page, '.res-done')).toEqual([
      'Référence : RY-9001',
      `Estimation : ${estimate}`,
      'Services : Transfert aéroport → hôtel',
    ]);
    expect(sent).toHaveLength(1);
  });

  test('plus assez de chambres (409) : retour au séjour, disponibilités rechargées', async ({
    page,
  }) => {
    await simulateRequest(page, apiError(409, 'NOT_ENOUGH_ROOMS', { conflicts: [] }));
    await reachReview(page);
    const reloaded = page.waitForRequest(/\/api\/availability\?/);
    await page.locator('#rsSend').click();
    await reloaded;
    await expect(page).not.toHaveURL(/step=/);
    await expect(page.locator('#t1')).toBeVisible();
    await expect(page.locator('.res-error')).toHaveText(
      "Il n'y a plus assez de chambres libres sur certaines nuits de votre séjour.",
    );
  });

  test('hébergement plus proposé (404) : retour au séjour, carte retirée', async ({ page }) => {
    await simulateRequest(page, apiError(404, 'ACCOMMODATION_NOT_FOUND'));
    await reachReview(page);
    await page.locator('#rsSend').click();
    await expect(page.locator('#t1')).toBeVisible();
    await expect(page.locator('.res-error')).toHaveText("Cet hébergement n'est plus proposé.");
    await expect(page.locator('.rroom[data-slug="chambre-standard"]')).toHaveCount(0);
    await expect(page).not.toHaveURL(/room=/);
  });

  test('champ refusé par l’API (400) : retour aux coordonnées, champ signalé', async ({ page }) => {
    await simulateRequest(
      page,
      apiError(400, 'VALIDATION_FAILED', { errors: { phone: 'INVALID_PHONE' } }),
    );
    await reachReview(page);
    await page.locator('#rsSend').click();
    await expect(page).toHaveURL(/step=details/);
    await expect(page.locator('#rsErr3')).toContainText('Téléphone : Numéro de téléphone invalide');
    await expect(page.locator('#rsTel')).toBeFocused();
    await expect(page.locator('#rsTel')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#rsFirst')).toHaveValue(GUEST.firstName);
    // Le champ corrigé n'est plus signalé.
    await page.fill('#rsTel', '+221 70 000 00 01');
    await expect(page.locator('#rsTel')).not.toHaveAttribute('aria-invalid', 'true');
  });

  test('date refusée par l’API (400) : retour au séjour, dates à choisir de nouveau', async ({
    page,
  }) => {
    await simulateRequest(
      page,
      apiError(400, 'VALIDATION_FAILED', { errors: { checkIn: 'PAST_DATE' } }),
    );
    await reachReview(page);
    await page.locator('#rsSend').click();
    await expect(page.locator('#t1')).toBeVisible();
    await expect(page.locator('.res-error')).toHaveText('Cette date est déjà passée.');
    await expect(page).not.toHaveURL(/in=/);
  });

  const reviewErrors = [
    {
      name: 'trop d’envois (429)',
      respond: apiError(429, 'TOO_MANY_REQUESTS'),
      text: "Trop d'envois en peu de temps. Patientez une minute, puis réessayez.",
    },
    {
      name: 'service indisponible (503)',
      respond: apiError(503, 'INTERNAL_ERROR'),
      text: "Votre demande n'a pas pu être envoyée : le service est momentanément indisponible.",
    },
    {
      name: 'réseau coupé',
      respond: (route: Route) => route.abort('internetdisconnected'),
      text: UNCERTAIN,
    },
  ];
  for (const item of reviewErrors) {
    test(`${item.name} : message sur la Vérification, nouvel essai possible`, async ({ page }) => {
      const quote = recordQuotes(page);
      let failed = false;
      await simulateRequest(page, async (route) => {
        if (!failed) {
          failed = true;
          await item.respond(route);
          return;
        }
        await route.fulfill({
          status: 201,
          json: { ...(await quote()), reference: 'RY-9002', status: 'PENDING' },
        });
      });
      await reachReview(page);
      await page.locator('#rsSend').click();
      await expect(page.locator('#rsErr4')).toContainText(item.text);
      await expect(page).toHaveURL(/step=review/);
      await expect(page.locator('#rsSend')).toBeEnabled();
      await page.locator('#rsSend').click();
      await expect(page).toHaveURL(/step=done/);
      await expect(page.locator('#rsErr4')).toHaveCount(0);
    });
  }

  test('délai dépassé (30 s, horloge simulée) : la demande est peut-être partie', async ({
    page,
  }) => {
    await page.clock.install();
    let pending: Route | null = null;
    await simulateRequest(page, async (route) => {
      // Aucune réponse : l'API ne répond pas.
      pending = route;
    });
    await reachReview(page);
    await page.locator('#rsSend').click();
    await expect(page.locator('#rsSend')).toHaveText('Envoi…');
    await expect.poll(() => pending).not.toBeNull();
    await page.clock.runFor(29_000);
    await expect(page.locator('#rsErr4')).toBeEmpty();
    await page.clock.runFor(1_500);
    await expect(page.locator('#rsErr4')).toContainText(UNCERTAIN);
    await expect(page.locator('#rsSend')).toBeEnabled();
    await expect(page.locator('#rsSend')).toHaveText('Envoyer ma demande');
    await (pending as Route | null)?.abort().catch(() => undefined);
  });

  test('champ piège rempli (robot) : envoyé tel quel, Merci sans référence', async ({ page }) => {
    const quote = recordQuotes(page);
    let website: unknown;
    await simulateRequest(page, async (route) => {
      website = (route.request().postDataJSON() as Record<string, unknown>)['website'];
      await route.fulfill({
        status: 201,
        json: { ...(await quote()), amount: null, reference: null, status: 'PENDING' },
      });
    });
    await reachReview(page);
    await page.locator('[data-step="4"] .res-actions .link').click();
    await page.locator('#rsHp').fill('https://spam.example.com', { force: true });
    await page.locator('.res-actions .btn').click();
    await page.locator('#rsSend').click();
    await expect(page).toHaveURL(/step=done/);
    expect(website).toBe('https://spam.example.com');
    expect(await recapRows(page, '.res-done')).toEqual([
      'Estimation : Sur devis',
      'Services : Transfert aéroport → hôtel',
    ]);
  });

  test('anglais : demande en anglais, heure d’arrivée en français, Merci traduit', async ({
    page,
  }) => {
    const quote = recordQuotes(page);
    let body: Record<string, unknown> = {};
    await simulateRequest(page, async (route) => {
      body = route.request().postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        status: 201,
        json: { ...(await quote()), reference: 'RY-9003', status: 'PENDING' },
      });
    });
    const estimate = await reachReview(page, { lang: 'en' });
    await expect(page.locator('#rsSend')).toHaveText('Send my request');
    await page.locator('#rsSend').click();
    await expect(page).toHaveURL(/\/en\/booking\/\?.*step=done/);
    expect(body).toMatchObject({ language: 'en', arrivalTime: GUEST.arrivalTime });
    await expect(page.locator('#t5')).toHaveText(`Thank you, ${GUEST.firstName}`);
    expect(await recapRows(page, '.res-done')).toEqual([
      'Reference : RY-9003',
      `Estimate : ${estimate}`,
      'Services : Airport → hotel transfer',
    ]);
  });
});
