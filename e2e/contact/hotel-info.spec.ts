/**
 * Coordonnées, horaires et prix lus dans l'API (site seulement, API locale avec les données du seed,
 * base de vérification seulement) : GET /api/settings et GET /api/extras sont lus par les tests,
 * jamais écrits dedans.
 * - Pied de page de chaque page (français et anglais) : adresse, téléphone, e-mail et lien WhatsApp
 *   de l'API ; aucun autre numéro ni e-mail dans la page.
 * - Contact : coordonnées, heures d'arrivée et de départ ; pages légales : coordonnées ; conditions
 *   générales : heures et prix des services (navette, chauffeur, lit supplémentaire).
 * - Données structurées de l'accueil (schema.org Hotel) : téléphone, e-mail, adresse et heures.
 * - Chaque page est rendue à la demande (aucune page pré-rendue) : la même réponse de l'API partout.
 * - Accueil : « Contactez-nous » (Excursions) mène au formulaire, sujet « Un séjour » ; barre de
 *   réservation rapide : « Nombre » (« Quantity »).
 * - Contact : « Vos informations servent uniquement… » sur une ligne, sauf sur téléphone et de 901
 *   à 1023 px (deux lignes), toujours en 13,5 px.
 * Sans réponse de l'API (rendu serveur), les pages s'affichent sans coordonnées : vérifié par les
 * tests unitaires (le serveur lit l'API, le navigateur ne peut pas la couper ici).
 *
 * Lancement : `npm run build`, puis `npx playwright test --project=contact` (API_URL : API locale
 * lancée avec SITE_URL=http://localhost:4000).
 */
import { Page, expect, test } from '@playwright/test';
import { open, plain } from '../support/booking';
import {
  ApiSettings,
  apiExtraPrice,
  apiSettings,
  enAmount,
  enHour,
  frAmount,
  frHour,
  telHref,
} from '../support/hotel-info';
import { EN_PAGES, FR_PAGES } from '../support/site-pages';

let settings: ApiSettings;

test.beforeAll(async () => {
  settings = await apiSettings();
  expect(settings.phone.length).toBeGreaterThan(0);
});

/** Liens d'appel, d'e-mail et WhatsApp de la page. */
async function contactHrefs(page: Page): Promise<string[]> {
  return page
    .locator('a[href^="tel:"], a[href^="mailto:"], a[href*="wa.me/"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')!));
}

test.describe('Coordonnées de l’API sur toutes les pages', () => {
  for (const path of [...FR_PAGES, ...EN_PAGES]) {
    test(`${path} : pied de page et liens de contact`, async ({ page }) => {
      const response = await page.goto(path, { waitUntil: 'load' });
      expect(response?.status()).toBe(200);
      const footer = page.locator('footer.footer .footer__top > div').first();
      const text = plain(await footer.textContent());
      expect(text).toContain(settings.phone);
      expect(text).toContain(settings.email);
      // Adresse : rue, puis quartier et ville après « · ».
      expect(text.replace(' · ', ', ')).toContain(settings.address);
      // Tous les liens de contact de la page sont ceux de l'API.
      const allowed = new Set([
        telHref(settings.phone),
        `mailto:${settings.email}`,
        ...(settings.whatsapp ? [`https://wa.me/${settings.whatsapp.replace(/\D/g, '')}`] : []),
      ]);
      for (const href of await contactHrefs(page)) {
        expect(allowed.has(href), href).toBe(true);
      }
    });
  }
});

test.describe('Pages qui citent les coordonnées et les horaires', () => {
  test('Contact : coordonnées et heures d’arrivée et de départ (français et anglais)', async ({
    page,
  }) => {
    await open(page, '/contact/');
    const details = await page.locator('.cinfo dd').allTextContents();
    expect(details.map(plain)).toEqual([
      settings.phone,
      ...(settings.whatsapp ? [settings.whatsapp] : []),
      settings.email,
      settings.address.replace(/,\s*(?=[^,]+,[^,]+$)/, ' '),
    ]);
    const hours = (await page.locator('.hours li').allTextContents()).map(plain);
    expect(hours).toContain(`Arrivée à partir de ${frHour(settings.checkInTime)}`);
    expect(hours).toContain(`Départ avant ${frHour(settings.checkOutTime)}`);

    await open(page, '/en/contact/');
    const enHours = (await page.locator('.hours li').allTextContents()).map(plain);
    expect(enHours).toContain(`Check-in from ${enHour(settings.checkInTime)}`);
    expect(enHours).toContain(`Check-out by ${enHour(settings.checkOutTime)}`);
  });

  test('pages légales : coordonnées de l’API (français et anglais)', async ({ page }) => {
    for (const path of [
      '/mentions-legales/',
      '/politique-de-confidentialite/',
      '/en/legal-notice/',
    ]) {
      await open(page, path);
      const body = plain(await page.locator('.legal__body').textContent());
      expect(body, path).toContain(settings.email);
      expect(body, path).toContain(settings.address);
      expect(body, path).toContain(settings.phone);
    }
  });

  test('conditions générales : heures et prix des services de l’API', async ({ page }) => {
    const [transfer, driver, extraBed] = await Promise.all([
      apiExtraPrice('trf-in'),
      apiExtraPrice('chauffeur'),
      apiExtraPrice('lit-sup'),
    ]);
    const [inHours, inMinutes] = settings.checkInTime.split(':');
    const [outHours, outMinutes] = settings.checkOutTime.split(':');

    await open(page, '/conditions-generales/');
    const s4 = plain(await page.locator('#s4').textContent());
    expect(s4).toContain(`Arrivée : à partir de ${Number(inHours)}h${inMinutes}.`);
    expect(s4).toContain(`Départ : avant ${Number(outHours)}h${outMinutes}.`);
    const s6 = plain(await page.locator('#s6').textContent());
    expect(s6).toContain(`Navette aéroport (AIBD) : ${frAmount(transfer)} par trajet`);
    expect(s6).toContain(`Voiture avec chauffeur dans Dakar : ${frAmount(driver)} par jour.`);
    expect(s6).toContain(`Lit supplémentaire : ${frAmount(extraBed)} par nuit.`);
    const s8 = plain(await page.locator('#s8').textContent());
    expect(s8).toContain(settings.address);
    expect(s8).toContain(settings.phone);

    await open(page, '/en/terms-and-conditions/');
    const enS6 = plain(await page.locator('#s6').textContent());
    expect(enS6).toContain(`Airport shuttle (AIBD): ${enAmount(transfer)} per trip`);
    expect(enS6).toContain(`Extra bed: ${enAmount(extraBed)} per night.`);
  });

  test('données structurées de l’accueil : téléphone, e-mail, adresse et heures de l’API', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'load' });
    const json = JSON.parse(
      (await page.locator('script[type="application/ld+json"]').first().textContent())!,
    );
    const hotel = Array.isArray(json) ? json.find((item) => item['@type'] === 'Hotel') : json;
    expect(hotel.telephone).toBe(telHref(settings.phone).replace('tel:', ''));
    expect(hotel.email).toBe(settings.email);
    expect(settings.address).toContain(hotel.address.streetAddress);
    expect(hotel.checkinTime).toBe(settings.checkInTime);
    expect(hotel.checkoutTime).toBe(settings.checkOutTime);
  });

  test('aucune page pré-rendue : les pages de présentation sont rendues à la demande', async ({
    request,
  }) => {
    // Une page pré-rendue serait servie avec les coordonnées du jour de la construction.
    for (const path of [
      '/notre-hotel/',
      '/restaurant/',
      '/seminaires/',
      '/conditions-generales/',
    ]) {
      const html = await (await request.get(path)).text();
      expect(html, path).toContain(settings.phone);
    }
  });
});

test.describe('Accueil et Contact : petits changements', () => {
  test('« Contactez-nous » (Excursions) : formulaire, sujet « Un séjour », focus sur le nom', async ({
    page,
  }) => {
    await open(page, '/');
    const link = page.locator('#excursions').getByRole('link', { name: 'Contactez-nous' });
    await expect(link).toHaveAttribute('href', /\/contact\/\?sujet=sejour#formulaire$/);
    await link.click();
    await expect(page).toHaveURL(/\/contact\/\?sujet=sejour#formulaire$/);
    await expect(page.locator('#cSubject')).toHaveValue('STAY');
    await expect(page.locator('#cName')).toBeFocused();
  });

  test('barre de réservation rapide : « Nombre » et « Quantity »', async ({ page }) => {
    await open(page, '/');
    await expect(page.locator('label[for="qbQty"]')).toHaveText('Nombre');
    await open(page, '/en/');
    await expect(page.locator('label[for="qbQty"]')).toHaveText('Quantity');
  });

  /** Lignes occupées par la phrase sous le formulaire, débordement de sa colonne (px), taille. */
  async function legalLine(page: Page): Promise<{ lines: number; overflow: number; size: string }> {
    return page.locator('.cform__legal').evaluate((element) => {
      const style = getComputedStyle(element);
      const form = element.closest('form')!;
      const padding = parseFloat(getComputedStyle(form).paddingRight);
      const box = element.getBoundingClientRect();
      return {
        lines: Math.round(box.height / parseFloat(style.lineHeight)),
        overflow: Math.round(box.right - (form.getBoundingClientRect().right - padding)),
        size: style.fontSize,
      };
    });
  }

  // Une ligne, sauf sur téléphone et de 901 à 1023 px (colonne du formulaire trop étroite) :
  // deux lignes, toujours en 13,5 px.
  const cases = [
    { width: 375, lines: 2 },
    { width: 641, lines: 1 },
    { width: 768, lines: 1 },
    { width: 901, lines: 2 },
    { width: 960, lines: 2 },
    { width: 1024, lines: 1 },
    { width: 1440, lines: 1 },
    { width: 2560, lines: 1 },
  ];
  for (const { width, lines } of cases) {
    test(`« Vos informations servent… » : ${lines} ligne(s) à ${width} px, 13,5 px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, '/contact/');
      const measure = await legalLine(page);
      expect(measure.lines).toBe(lines);
      expect(measure.overflow).toBeLessThanOrEqual(0);
      expect(measure.size).toBe('13.5px');
    });
  }
});
