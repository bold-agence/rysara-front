/**
 * Page Contact (site seulement, API locale avec les données du seed, base de vérification
 * seulement) :
 * - un seul vrai message par passage (POST /api/messages, coordonnées inventées) : « Message reçu »,
 *   un seul envoi malgré le double clic, rien gardé dans le navigateur ;
 * - champs à compléter ou mal formés ;
 * - réponses simulées dans le navigateur (`page.route`) : 400 par champ, 413, 429, 503, réseau
 *   coupé, délai dépassé (horloge simulée, aucune attente réelle), champ piège, envoi en cours ;
 * - sujet pré-choisi par `?sujet=` (boutons « Demander un devis » de Séminaires, en français et en
 *   anglais), valeur inconnue ignorée, adresse canonique sans paramètre ;
 * - ancre `#formulaire` : arrivée sous le rideau déjà sur le formulaire (sous l'en-tête), sujet
 *   gardé, focus sur le premier champ, sans défilement après le lever du rideau ; aussi avec moins
 *   d'animations et en ouverture directe ;
 * - montants de la FAQ et du bandeau lus dans l'API ; sans réponse de l'API ou sans le service, les
 *   phrases s'affichent sans montant, avec un renvoi vers le contact ;
 * - FAQ : une seule question ouverte, lien « FAQ » du pied de page ; envoi sans JavaScript (rien
 *   dans l'adresse) ; anglais.
 *
 * Lancement : `npm run build`, puis `npx playwright test --project=contact` (API_URL : API locale
 * lancée avec SITE_URL=http://localhost:4000). Limite de l'API : 3 messages par minute et par
 * adresse IP ; un passage n'en envoie qu'un.
 */
import { Page, Request, Route, expect, test } from '@playwright/test';
import { open, plain } from '../support/booking';
import { recordFrames, visibleFrames, waitForStill } from '../support/frame-recorder';
import { API_URL } from '../support/viewports';

/** Coordonnées inventées (domaine réservé example.com, numéro fictif). */
const VISITOR = {
  fullName: 'Awa Essai',
  email: 'awa.essai@example.com',
  phone: '+221 70 000 00 00',
  body: 'Message de test automatique, à ignorer.',
} as const;

const UNCERTAIN = 'votre message est peut-être parti';
const NO_PRICE_HINT = 'Pour les tarifs, contactez-nous au';

async function fill(page: Page, subject = 'STAY'): Promise<void> {
  await page.fill('#cName', VISITOR.fullName);
  await page.fill('#cMail', VISITOR.email);
  await page.fill('#cTel', VISITOR.phone);
  await page.selectOption('#cSubject', subject);
  await page.fill('#cMsg', VISITOR.body);
}

/** Envois faits par la page (POST /api/messages). */
function recordMessages(page: Page): Request[] {
  const sent: Request[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && /\/api\/messages$/.test(request.url())) {
      sent.push(request);
    }
  });
  return sent;
}

/** Réponse simulée de POST /api/messages. */
async function simulateMessage(page: Page, respond: (route: Route) => Promise<void>) {
  await page.route(/\/api\/messages$/, (route) =>
    route.request().method() === 'POST' ? respond(route) : route.fallback(),
  );
}

/** Erreur de l'API au format de rysara-api. */
function apiError(status: number, code: string, extra: Record<string, unknown> = {}) {
  return (route: Route) =>
    route.fulfill({ status, json: { statusCode: status, code, message: code, ...extra } });
}

const send = (page: Page) => page.locator('#contactForm [type=submit]');

/**
 * Formulaire hydraté : Angular retire l'attribut `ngh` (posé par le rendu serveur) une fois le
 * composant repris par l'application. Avant, un clic n'atteindrait pas encore le formulaire.
 */
const hydrated = (page: Page) =>
  page.locator('#contactForm:not([ngh])').waitFor({ state: 'attached' });

async function openContact(page: Page, path: string): Promise<void> {
  await open(page, path);
  await hydrated(page);
}

/** Réponse « navette » de la FAQ. */
const shuttleAnswer = (page: Page) =>
  page.locator('.faq__item').nth(6).locator('.faq__a').textContent().then(plain);

test.describe('Message réel', () => {
  // Pas de seconde tentative : elle enverrait un deuxième vrai message.
  test.describe.configure({ retries: 0 });

  test('envoi, « Message reçu », un seul envoi, rien gardé dans le navigateur', async ({
    page,
  }) => {
    const sent = recordMessages(page);
    await openContact(page, '/contact/');
    await fill(page, 'EVENT');
    const answer = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' && /\/api\/messages$/.test(response.url()),
    );
    await send(page).dblclick();
    const response = await answer;
    expect(response.status()).toBe(201);
    expect(await response.json()).toEqual({ received: true });
    expect(response.request().postDataJSON()).toEqual({
      fullName: VISITOR.fullName,
      email: VISITOR.email,
      phone: VISITOR.phone,
      subject: 'EVENT',
      body: VISITOR.body,
      language: 'fr',
    });

    await expect(page.locator('#cDone')).toBeVisible();
    await expect(page.locator('#cDoneTitle')).toHaveText(
      'Merci, nous revenons vers vous très vite.',
    );
    await expect(page.locator('#cDoneTitle')).toBeFocused();
    await expect(page.locator('#cName')).toHaveValue('');
    expect(sent).toHaveLength(1);
    await expect(page).toHaveURL(/\/contact\/$/);

    const saved = await page.evaluate(() => JSON.stringify({ ...sessionStorage, ...localStorage }));
    for (const value of [VISITOR.email, VISITOR.phone, VISITOR.fullName]) {
      expect(saved).not.toContain(value);
    }
  });
});

test.describe('Formulaire', () => {
  test('champs à compléter, e-mail et téléphone mal formés', async ({ page }) => {
    const sent = recordMessages(page);
    await openContact(page, '/contact/');
    await send(page).click();
    await expect(page.locator('#cErr')).toHaveText('Merci de compléter les champs indiqués.');
    await expect(page.locator('#cName')).toBeFocused();
    for (const id of ['cName', 'cMail', 'cSubject', 'cMsg']) {
      await expect(page.locator(`#${id}`)).toHaveAttribute('aria-invalid', 'true');
    }
    await expect(page.locator('#cTel')).not.toHaveAttribute('aria-invalid', 'true');

    await fill(page);
    await page.fill('#cMail', 'awa.essai@example');
    await send(page).click();
    await expect(page.locator('#cErr')).toHaveText('Adresse e-mail invalide.');
    await expect(page.locator('#cMail')).toBeFocused();

    await page.fill('#cMail', VISITOR.email);
    await page.fill('#cTel', 'abc');
    await send(page).click();
    await expect(page.locator('#cErr')).toContainText('Numéro de téléphone invalide');
    await expect(page.locator('#cTel')).toBeFocused();
    expect(sent).toHaveLength(0);
  });

  test('envoi en cours : bouton désactivé, un seul envoi, puis « Message reçu »', async ({
    page,
  }) => {
    const sent = recordMessages(page);
    let release: (() => void) | null = null;
    await simulateMessage(page, async (route) => {
      await new Promise<void>((resolve) => (release = resolve));
      await route.fulfill({ status: 201, json: { received: true } });
    });
    await openContact(page, '/contact/');
    await fill(page);
    await send(page).click();
    await expect(send(page)).toHaveText('Envoi…');
    await expect(send(page)).toBeDisabled();
    await expect(send(page)).toHaveAttribute('aria-busy', 'true');
    // Nouvel envoi (touche Entrée) pendant l'envoi : ignoré.
    await page.locator('#contactForm').evaluate((form: HTMLFormElement) => form.requestSubmit());
    await expect.poll(() => release).not.toBeNull();
    (release as (() => void) | null)?.();
    await expect(page.locator('#cDone')).toBeVisible();
    expect(sent).toHaveLength(1);
  });

  test('champ refusé par l’API (400) : champ signalé, focus', async ({ page }) => {
    await simulateMessage(
      page,
      apiError(400, 'VALIDATION_FAILED', { errors: { email: 'INVALID_EMAIL' } }),
    );
    await openContact(page, '/contact/');
    await fill(page);
    await send(page).click();
    await expect(page.locator('#cErr')).toHaveText('E-mail : Adresse e-mail invalide.');
    await expect(page.locator('#cMail')).toBeFocused();
    await expect(page.locator('#cMail')).toHaveAttribute('aria-invalid', 'true');
    await expect(send(page)).toBeEnabled();
  });

  const failures = [
    {
      name: 'message trop long (413)',
      respond: apiError(413, 'PAYLOAD_TOO_LARGE'),
      text: 'Votre message est trop long. Raccourcissez-le et réessayez.',
    },
    {
      name: 'trop d’envois (429)',
      respond: apiError(429, 'TOO_MANY_REQUESTS'),
      text: "Trop d'envois en peu de temps. Patientez une minute, puis réessayez.",
    },
    {
      name: 'service indisponible (503)',
      respond: apiError(503, 'INTERNAL_ERROR'),
      text: 'le service est momentanément indisponible',
    },
    {
      name: 'réseau coupé',
      respond: (route: Route) => route.abort('internetdisconnected'),
      text: UNCERTAIN,
    },
  ];
  for (const failure of failures) {
    test(`${failure.name} : message, nouvel essai possible`, async ({ page }) => {
      await simulateMessage(page, failure.respond);
      await openContact(page, '/contact/');
      await fill(page);
      await send(page).click();
      await expect(page.locator('#cErr')).toContainText(failure.text);
      await expect(send(page)).toBeEnabled();
      await expect(page.locator('#cDone')).toBeHidden();
      await expect(page.locator('#cName')).toHaveValue(VISITOR.fullName);
    });
  }

  test('délai dépassé (30 s, horloge simulée) : le message est peut-être parti', async ({
    page,
  }) => {
    await page.clock.install();
    let pending: Route | null = null;
    await simulateMessage(page, async (route) => {
      // Aucune réponse : l'API ne répond pas.
      pending = route;
    });
    await openContact(page, '/contact/');
    await fill(page);
    await send(page).click();
    await expect(send(page)).toHaveText('Envoi…');
    await expect.poll(() => pending).not.toBeNull();
    await page.clock.runFor(29_000);
    await expect(page.locator('#cErr')).toBeEmpty();
    await page.clock.runFor(1_500);
    await expect(page.locator('#cErr')).toContainText(UNCERTAIN);
    await expect(page.locator('#cErr')).toContainText(/\+221/);
    await expect(send(page)).toBeEnabled();
    await (pending as Route | null)?.abort().catch(() => undefined);
  });

  test('saisie avant le démarrage de l’application : gardée et envoyée', async ({ page }) => {
    const sent = recordMessages(page);
    await simulateMessage(page, (route) =>
      route.fulfill({ status: 201, json: { received: true } }),
    );
    // Scripts retenus : la page rendue par le serveur est affichée, l'application pas encore.
    let releaseScripts: () => void = () => undefined;
    const scriptsHeld = new Promise<void>((resolve) => (releaseScripts = resolve));
    await page.route(/\.m?js$/, async (route) => {
      await scriptsHeld;
      await route.continue();
    });
    await page.goto('/contact/?sujet=restaurant', { waitUntil: 'commit' });
    await page.locator('#cMsg').waitFor({ state: 'attached' });
    await fill(page, 'EVENT');
    releaseScripts();
    await hydrated(page);
    // Les liaisons du formulaire n'ont pas vidé la saisie, ni remplacé le sujet choisi.
    await expect(page.locator('#cName')).toHaveValue(VISITOR.fullName);
    await expect(page.locator('#cSubject')).toHaveValue('EVENT');
    await send(page).click();
    await expect(page.locator('#cDone')).toBeVisible();
    expect(sent).toHaveLength(1);
    expect(sent[0].postDataJSON()).toMatchObject({
      fullName: VISITOR.fullName,
      email: VISITOR.email,
      phone: VISITOR.phone,
      subject: 'EVENT',
      body: VISITOR.body,
    });
  });

  test('champ piège rempli (robot) : envoyé tel quel, l’API décide', async ({ page }) => {
    const sent = recordMessages(page);
    await simulateMessage(page, (route) =>
      route.fulfill({ status: 201, json: { received: true } }),
    );
    await openContact(page, '/contact/');
    await fill(page);
    await page.locator('#cHp').evaluate((input: HTMLInputElement) => {
      input.value = 'https://spam.example.com';
      input.dispatchEvent(new Event('input'));
    });
    await send(page).click();
    await expect(page.locator('#cDone')).toBeVisible();
    expect(sent[0].postDataJSON()).toMatchObject({ website: 'https://spam.example.com' });
  });
});

test.describe('Sans JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('envoi en POST : aucune coordonnée dans l’adresse', async ({ page }) => {
    await page.goto('/contact/', { waitUntil: 'load' });
    await fill(page);
    await Promise.all([page.waitForEvent('load'), send(page).click()]);
    expect(new URL(page.url()).search).toBe('');
    expect(decodeURIComponent(page.url())).not.toContain(VISITOR.email);
  });
});

test.describe('Sujet pré-choisi', () => {
  test('« Demander un devis » de Séminaires : sujet événement, adresse gardée', async ({
    page,
  }) => {
    await open(page, '/seminaires/');
    await page.getByRole('link', { name: 'Demander un devis' }).first().click();
    await expect(page).toHaveURL(/\/contact\/\?sujet=evenement#formulaire$/);
    await expect(page.locator('#cSubject')).toHaveValue('EVENT');
  });

  test('anglais : « Request a quote », même paramètre', async ({ page }) => {
    await open(page, '/en/meetings-events/');
    await page.getByRole('link', { name: 'Request a quote' }).first().click();
    await expect(page).toHaveURL(/\/en\/contact\/\?sujet=evenement#formulaire$/);
    await expect(page.locator('#cSubject')).toHaveValue('EVENT');
    await expect(page.locator('#cSubject option:checked')).toHaveText('A meeting or an event');
  });

  test('chargement direct, valeur inconnue ignorée, adresse canonique sans paramètre', async ({
    page,
  }) => {
    await openContact(page, '/contact/?sujet=restaurant');
    await expect(page.locator('#cSubject')).toHaveValue('RESTAURANT');
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(canonical).toMatch(/\/contact\/$/);

    await openContact(page, '/contact/?sujet=mariage');
    await expect(page.locator('#cSubject')).toHaveValue('');
    await expect(page).toHaveURL(/\?sujet=mariage$/);
  });
});

test.describe('Ancre du formulaire', () => {
  /** Écart toléré (px) entre le formulaire et sa place, sous l'en-tête. */
  const TOLERANCE = 2;

  const cases = [
    { lang: 'fr', from: '/seminaires/', link: 'Demander un devis', to: '/contact/' },
    { lang: 'en', from: '/en/meetings-events/', link: 'Request a quote', to: '/en/contact/' },
  ] as const;

  for (const reducedMotion of ['reduce', 'no-preference'] as const) {
    test.describe(`mouvements ${reducedMotion}`, () => {
      test.use({ reducedMotion });

      for (const item of cases) {
        test(`${item.lang} : « ${item.link} » → formulaire à sa place, sujet gardé, focus sur le nom`, async ({
          page,
        }) => {
          const recording = await recordFrames(page, 'formulaire');
          await open(page, item.from);
          const since = Date.now();
          await page.getByRole('link', { name: item.link }).first().click();
          await expect(page).toHaveURL(/\?sujet=evenement#formulaire$/);
          const final = await waitForStill(page, recording, item.to, { since });

          // Aucune image visible ailleurs que sur le formulaire (ni le haut de la page, ni un saut
          // après le lever du rideau).
          const misplaced = visibleFrames(recording.frames, item.to, since).filter(
            (frame) => frame.offset === null || Math.abs(frame.offset) > TOLERANCE,
          );
          expect(misplaced.map((frame) => `y=${frame.y} écart=${frame.offset}`)).toEqual([]);
          expect(Math.abs(final.offset ?? Infinity)).toBeLessThanOrEqual(TOLERANCE);

          await expect(page.locator('#cSubject')).toHaveValue('EVENT');
          await expect(page.locator('#cName')).toBeFocused();
          // Le focus n'a pas fait défiler la page.
          expect(await page.evaluate(() => Math.round(scrollY))).toBe(final.y);
        });
      }

      test('ouverture directe avec l’ancre : formulaire à sa place, focus sur le nom', async ({
        page,
      }) => {
        const recording = await recordFrames(page, 'formulaire');
        await openContact(page, '/contact/?sujet=restaurant#formulaire');
        const final = await waitForStill(page, recording, '/contact/');
        expect(Math.abs(final.offset ?? Infinity)).toBeLessThanOrEqual(TOLERANCE);
        await expect(page.locator('#cSubject')).toHaveValue('RESTAURANT');
        await expect(page.locator('#cName')).toBeFocused();
        expect(await page.evaluate(() => Math.round(scrollY))).toBe(final.y);
      });
    });
  }

  test('liens généraux (menu, pied de page) : page Contact sans sujet ni ancre', async ({
    page,
  }) => {
    await open(page, '/');
    await expect(
      page.locator('.footer').getByRole('link', { name: 'Contact', exact: true }),
    ).toHaveAttribute('href', /\/contact\/?$/);
    const menuHref = await page
      .locator('.menu__small a', { hasText: /^Contact$/ })
      .first()
      .getAttribute('href');
    expect(menuHref).toMatch(/\/contact\/?$/);
  });
});

test.describe('Montants de l’API', () => {
  /** Montants du seed, lus dans l'API (jamais écrits dans le test). */
  async function apiPrices(): Promise<{ transfer: number; driver: number }> {
    const response = await fetch(`${API_URL}/extras`);
    expect(response.ok, `API ${API_URL} : services`).toBe(true);
    const extras = (await response.json()) as { code: string; price: number | null }[];
    const price = (code: string) => extras.find((extra) => extra.code === code)?.price ?? 0;
    return { transfer: price('trf-in'), driver: price('chauffeur') };
  }

  const fr = (value: number) => `${String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`;
  const en = (value: number) => `${value.toLocaleString('en-US')} FCFA`;

  test('FAQ et bandeau « Accès » : montants lus dans l’API (français et anglais)', async ({
    page,
  }) => {
    const prices = await apiPrices();
    expect(prices.transfer).toBeGreaterThan(0);
    expect(prices.driver).toBeGreaterThan(0);

    await openContact(page, '/contact/');
    const answer = await shuttleAnswer(page);
    expect(answer).toContain(`${fr(prices.transfer)} le trajet`);
    expect(answer).toContain(`${fr(prices.driver)} la journée`);
    expect(answer).not.toContain(NO_PRICE_HINT);
    expect(plain(await page.locator('#acces').textContent())).toContain(fr(prices.transfer));

    await openContact(page, '/en/contact/');
    expect(await shuttleAnswer(page)).toContain(`${en(prices.transfer)} per trip`);
  });

  /** Arrivée sur Contact depuis Séminaires : le résolveur lit /api/extras dans le navigateur. */
  async function reachContactWithExtras(page: Page, respond: (route: Route) => Promise<void>) {
    await open(page, '/seminaires/');
    await page.route(/\/api\/extras$/, respond);
    const asked = page.waitForRequest(/\/api\/extras$/);
    await page.getByRole('link', { name: 'Demander un devis' }).first().click();
    await asked;
    await expect(page.locator('#contactForm')).toBeVisible();
  }

  const missing = [
    { name: 'API indisponible (503)', respond: apiError(503, 'INTERNAL_ERROR') },
    {
      name: 'réseau coupé',
      respond: (route: Route) => route.abort('internetdisconnected'),
    },
    {
      name: 'services absents',
      respond: (route: Route) => route.fulfill({ status: 200, json: [] }),
    },
  ];
  for (const item of missing) {
    test(`${item.name} : réponses sans montant, renvoi vers le contact`, async ({ page }) => {
      await reachContactWithExtras(page, item.respond);
      const answer = await shuttleAnswer(page);
      expect(answer).not.toMatch(/FCFA|\d 000/);
      expect(answer).toContain("Oui, nous organisons votre transfert depuis l'aéroport AIBD.");
      expect(answer).toContain(NO_PRICE_HINT);
      const banner = plain(await page.locator('#acces').textContent());
      expect(banner).not.toContain('FCFA');
      expect(banner).toContain("Transfert depuis l'aéroport AIBD sur demande");
      expect(plain(await page.locator('main').textContent())).not.toContain('FCFA');
    });
  }
});

test.describe('FAQ', () => {
  test('une seule question ouverte à la fois', async ({ page }) => {
    await openContact(page, '/contact/');
    const items = page.locator('.faq__item');
    await expect(items).toHaveCount(13);
    await items.nth(0).locator('summary').click();
    await expect(items.nth(0)).toHaveAttribute('open', '');
    await items.nth(6).locator('summary').click();
    await expect(items.nth(6)).toHaveAttribute('open', '');
    await expect(items.nth(0)).not.toHaveAttribute('open', '');
    await expect(page.locator('details.faq__item[open]')).toHaveCount(1);
  });

  for (const reducedMotion of ['reduce', 'no-preference'] as const) {
    test.describe(`mouvements ${reducedMotion}`, () => {
      test.use({ reducedMotion });

      test('lien « FAQ » du pied de page : la FAQ à l’écran', async ({ page }) => {
        await open(page, '/');
        await page.locator('.footer').getByRole('link', { name: 'FAQ' }).click();
        await expect(page).toHaveURL(/\/contact\/#faq$/);
        await expect(page.locator('#faq .faq__head')).toBeInViewport();
      });
    });
  }
});

test.describe('Anglais', () => {
  test('textes, erreurs et sujets en anglais, message en anglais', async ({ page }) => {
    const sent = recordMessages(page);
    await simulateMessage(page, (route) =>
      route.fulfill({ status: 201, json: { received: true } }),
    );
    await openContact(page, '/en/contact/');
    await expect(page.locator('h1')).toContainText(/contact/i);
    await expect(send(page)).toHaveText('Send message');
    await send(page).click();
    await expect(page.locator('#cErr')).toHaveText('Please complete the highlighted fields.');
    await expect(page.locator('.faq__item').nth(6).locator('summary')).toHaveText(
      'Do you offer an airport shuttle?',
    );
    await fill(page, 'RESTAURANT');
    await send(page).click();
    await expect(page.locator('#cDoneTitle')).toHaveText(
      'Thank you, we will get back to you very soon.',
    );
    expect(sent[0].postDataJSON()).toMatchObject({ language: 'en', subject: 'RESTAURANT' });
  });
});
