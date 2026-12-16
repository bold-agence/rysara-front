/**
 * Outils communs des tests de la page Réservation (parcours, flexibilité) : séjour d'exemple,
 * attentes, coordonnées inventées et réponses simulées de POST /api/reservations.
 * Les dates sont fixes (2027) : à avancer quand elles seront passées.
 */
import { Page, Request, Route, expect } from '@playwright/test';

export const CHECK_IN = '2027-03-10';

/** Paramètres d'un séjour de `nights` nuits à partir du 10 mars 2027. */
export function stay(nights: number): string {
  const out = new Date(`${CHECK_IN}T12:00:00Z`);
  out.setUTCDate(out.getUTCDate() + nights);
  return `in=${CHECK_IN}&out=${out.toISOString().slice(0, 10)}`;
}

/** Texte aux espaces réduits (\s couvre aussi les espaces fines et insécables). */
export const plain = (text: string | null) => (text ?? '').replace(/\s+/g, ' ').trim();

export async function open(page: Page, path: string): Promise<void> {
  await page.goto(path, { waitUntil: 'load' });
  await page.waitForFunction(() => document.body.classList.contains('ready'));
}

/** Attend la fin des appels (plus de « Vérification… », estimation à jour). */
export async function settled(page: Page): Promise<void> {
  await expect(page.locator('.res-count')).not.toContainText(/Vérification|Checking/);
  await expect(page.locator('.res-sum__total b[aria-busy="true"]')).toHaveCount(0);
}

export async function total(page: Page): Promise<string> {
  await settled(page);
  return plain(await page.locator('.res-sum__total b').textContent());
}

/** Lignes d'un récapitulatif (`libellé : valeur`). */
export async function recapRows(page: Page, scope: string): Promise<string[]> {
  return page
    .locator(`${scope} .recap > div`)
    .evaluateAll((rows) =>
      rows.map(
        (row) =>
          `${row.querySelector('dt')?.textContent?.trim()} : ${row.querySelector('dd')?.textContent?.trim()}`,
      ),
    )
    .then((rows) => rows.map(plain));
}

export async function checkExtras(page: Page, codes: readonly string[]): Promise<void> {
  for (const code of codes) {
    await page.locator(`.svc[data-svc="${code}"]`).click();
  }
}

/** Coordonnées inventées (domaine réservé example.com, numéro fictif). */
export const GUEST = {
  firstName: 'Awa',
  lastName: 'Essai',
  email: 'awa.essai@example.com',
  phone: '+221 70 000 00 00',
  country: 'Sénégal',
  arrivalTime: '15 h – 18 h',
  message: 'Demande de test automatique, à ignorer.',
} as const;

export type Guest = { readonly [K in keyof typeof GUEST]: string };

/** Remplit l'étape Coordonnées et coche les conditions générales. */
export async function fillDetails(page: Page, guest: Guest = GUEST): Promise<void> {
  await page.fill('#rsFirst', guest.firstName);
  await page.fill('#rsLast', guest.lastName);
  await page.fill('#rsMail', guest.email);
  await page.fill('#rsTel', guest.phone);
  await page.fill('#rsCountry', guest.country);
  await page.selectOption('#rsTime', guest.arrivalTime);
  await page.fill('#rsMsg', guest.message);
  await page.check('#rsCgv');
}

/**
 * Séjour choisi (Chambre Standard, 3 nuits, transfert d'arrivée), puis Coordonnées remplies :
 * arrivée sur l'étape Vérification. Renvoie l'estimation affichée avant l'envoi.
 */
export async function reachReview(
  page: Page,
  { lang = 'fr', guest = GUEST }: { lang?: 'fr' | 'en'; guest?: Guest } = {},
): Promise<string> {
  const path = lang === 'fr' ? '/reservation/' : '/en/booking/';
  await open(page, `${path}?${stay(3)}&room=chambre-standard`);
  await settled(page);
  await checkExtras(page, ['trf-in']);
  const estimate = await total(page);
  await page.locator('.res-actions .btn').click();
  await expect(page).toHaveURL(/step=details/);
  await fillDetails(page, guest);
  await page.locator('.res-actions .btn').click();
  await expect(page).toHaveURL(/step=review/);
  await expect(page.locator('#t4')).toBeFocused();
  return estimate;
}

/** Envois de demandes (POST /api/reservations) faits par la page. */
export function recordRequests(page: Page): Request[] {
  const sent: Request[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && /\/api\/reservations$/.test(request.url())) {
      sent.push(request);
    }
  });
  return sent;
}

/**
 * Réponse simulée de POST /api/reservations (le devis, /api/reservations/quote, n'est pas touché) :
 * `respond` reçoit la requête interceptée et répond ou coupe.
 */
export async function simulateRequest(
  page: Page,
  respond: (route: Route) => Promise<void>,
): Promise<void> {
  await page.route(/\/api\/reservations$/, (route) =>
    route.request().method() === 'POST' ? respond(route) : route.fallback(),
  );
}

/**
 * Dernier devis reçu par la page (POST /api/reservations/quote) : sert de corps aux demandes
 * enregistrées simulées, avec la référence en plus. Le corps est lu dès la réponse ; un corps devenu
 * illisible (devis remplacé entre-temps) est ignoré.
 */
export function recordQuotes(page: Page): () => Promise<Record<string, unknown>> {
  let latest: Record<string, unknown> | null = null;
  let reading: Promise<unknown> = Promise.resolve();
  page.on('response', (response) => {
    if (/\/api\/reservations\/quote$/.test(response.url()) && response.ok()) {
      reading = response.json().then(
        (body: Record<string, unknown>) => (latest = body),
        () => undefined,
      );
    }
  });
  return async () => {
    await reading;
    if (!latest) {
      throw new Error('No quote received by the page');
    }
    return latest;
  };
}
