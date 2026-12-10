/**
 * Liens et boutons du site, en français et en anglais (projet `links`, site seulement).
 *
 * Sur chacune des 36 pages, tous les liens du DOM : en-tête, menu et panneau « Réserver » (présents
 * même fermés), pied de page, boutons des pages, sous-navigation, fil d'Ariane (lien affiché et
 * données structurées BreadcrumbList), liens d'ancre et `?sujet=`. Pour chaque lien :
 * - la page cible répond 200 et n'est pas une page « introuvable » ;
 * - le lien reste dans la langue de la page ; le bouton FR/EN mène à la page équivalente ;
 * - l'ancre vise un id présent dans la page cible (ou dans la page même pour `#section`), et le
 *   libellé du lien désigne bien cette section : un de ses mots est dans le titre de la section (titre,
 *   surtitre ou aria-label), sauf les libellés génériques (« Découvrir → », image seule) et les
 *   liens qui nomment la page visée (fil d'Ariane) ;
 * - `?sujet=` est une valeur connue de la page Contact ;
 * - un lien externe s'ouvre dans un nouvel onglet ; un document en français lié depuis une page
 *   anglaise le signale (`hreflang="fr"`, « (in French) »).
 * Puis : bouton FR/EN juste dès que la page est utilisable (avant la fin de la première navigation),
 * envoi du panneau « Réserver » et de la barre de réservation de l'accueil.
 *
 * Lancement : `npm run build`, puis `npx playwright test --project=links` (API locale API_URL,
 * lancée avec SITE_URL=http://localhost:4000). Aucune demande n'est envoyée.
 */
import { APIRequestContext, Page, expect, test } from '@playwright/test';
import { EN_PAGES, FR_PAGES, equivalentPage, langOf } from '../support/site-pages';

/** Valeurs de `?sujet=` comprises par la page Contact. */
const SUBJECTS = ['sejour', 'evenement', 'restaurant', 'autre'];

/** Lien relevé dans la page. */
interface FoundLink {
  readonly href: string;
  readonly absolute: string;
  readonly text: string;
  readonly zone: string;
  readonly switcher: boolean;
  readonly hreflang: string | null;
  readonly newTab: boolean;
  readonly structuredData?: boolean;
}

interface Target {
  readonly status: number;
  readonly location: string | null;
  readonly html: string;
}

/** Pages cibles déjà demandées (par processus de test). */
const targets = new Map<string, Promise<Target>>();

function fetchTarget(request: APIRequestContext, path: string): Promise<Target> {
  let target = targets.get(path);
  if (!target) {
    target = request.get(path, { maxRedirects: 0 }).then(async (response) => ({
      status: response.status(),
      location: response.headers()['location'] ?? null,
      html: response.status() === 200 ? await response.text() : '',
    }));
    targets.set(path, target);
  }
  return target;
}

async function openReady(page: Page, path: string): Promise<void> {
  await page.goto(path, { waitUntil: 'load' });
  await page.waitForFunction(() => document.body.classList.contains('ready'));
}

/** Tous les liens de la page (sauf l'agrandissement des photos) et le fil d'Ariane des données structurées. */
async function collectLinks(page: Page): Promise<FoundLink[]> {
  return page.evaluate(() => {
    const zoneOf = (a: Element) =>
      a.closest('#menu')
        ? 'menu'
        : a.closest('#book')
          ? 'panneau'
          : a.closest('footer')
            ? 'pied de page'
            : a.closest('#header')
              ? 'en-tête'
              : a.closest('.subnav')
                ? 'sous-navigation'
                : a.closest('.crumbs, [aria-label*="Ariane"], [aria-label*="readcrumb"]')
                  ? "fil d'Ariane"
                  : 'page';
    const links = [...document.querySelectorAll<HTMLAnchorElement>('a[href]:not([data-lb])')].map(
      (a) => ({
        href: a.getAttribute('href') ?? '',
        absolute: a.href,
        text: (a.textContent || a.getAttribute('aria-label') || '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 50),
        zone: zoneOf(a),
        switcher: !!a.closest('.lang, .menu__lang'),
        hreflang: a.getAttribute('hreflang'),
        newTab: a.target === '_blank',
      }),
    );
    const crumbs = [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap(
      (script) => {
        try {
          const data: unknown = JSON.parse(script.textContent ?? '');
          const items = (Array.isArray(data) ? data : [data]) as {
            '@type'?: string;
            itemListElement?: { item?: string }[];
          }[];
          return items
            .filter((item) => item['@type'] === 'BreadcrumbList')
            .flatMap((list) => (list.itemListElement ?? []).map((element) => element.item ?? ''));
        } catch {
          return [];
        }
      },
    );
    return [
      ...links,
      ...crumbs.map((url) => ({
        href: url,
        absolute: url,
        text: 'BreadcrumbList',
        zone: "fil d'Ariane (données structurées)",
        switcher: false,
        hreflang: null,
        newTab: false,
        structuredData: true,
      })),
    ];
  });
}

/** Mots sans valeur pour reconnaître une section (articles, possessifs, verbes des boutons). */
const STOP_WORDS = new Set(
  (
    'le la les l un une notre nos votre vos du de des d et a au aux en sur voir decouvrir ' +
    'the a an our your of and to in on see view discover'
  ).split(' '),
);

/**
 * Libellés repris du template dont le mot ne figure pas dans le titre de la section : mot du
 * libellé → mot attendu dans le titre. « Meetings » mène à « Seminars & conferences » ; la section
 * des avis n'a pas de titre, seulement le surtitre « Ils nous ont fait confiance ».
 */
const LABEL_EQUIVALENTS: Readonly<Record<string, string>> = {
  meetings: 'seminars',
  temoignages: 'confiance',
  testimonials: 'trusted',
};

/** Mots significatifs d'un texte : sans accents, en minuscules, sans chiffres ni mots vides. */
function significantWords(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((word) => word.length >= 3 && !STOP_WORDS.has(word));
}

/**
 * Le libellé désigne-t-il la section ? Vrai si un de ses mots (ses 5 premières lettres :
 * « appartements » ↔ « Appart'Hôtel ») commence un mot du titre. `null` : libellé générique.
 */
function labelMatchesSection(label: string, title: string): boolean | null {
  const labelWords = significantWords(label);
  if (!labelWords.length) {
    return null;
  }
  const titleWords = significantWords(title);
  return labelWords.some((word) => {
    const expected = LABEL_EQUIVALENTS[word] ?? word;
    return titleWords.some((titleWord) => titleWord.startsWith(expected.slice(0, 5)));
  });
}

/**
 * Titre d'une section : son premier titre (h1 à h3), son surtitre (`.label`) et son aria-label ;
 * et titre de la page (h1 et <title>). Dans la page affichée, ou dans le HTML d'une autre page.
 * `section` vaut `null` si la section n'existe pas.
 */
function titlesOf(
  page: Page,
  id: string,
  html: string | null,
): Promise<{ section: string | null; page: string }> {
  return page.evaluate(
    ({ id, html }) => {
      const doc = html ? new DOMParser().parseFromString(html, 'text/html') : document;
      const clean = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();
      const join = (texts: (string | null | undefined)[]) =>
        texts.map(clean).filter(Boolean).join(' · ');
      const section = doc.getElementById(id);
      return {
        section: section
          ? join([
              section.querySelector('h1, h2, h3')?.textContent,
              section.querySelector('.label')?.textContent,
              section.getAttribute('aria-label'),
            ])
          : null,
        page: join([doc.querySelector('h1')?.textContent, doc.title]),
      };
    },
    { id, html },
  );
}

/** Problème de libellé d'un lien vers une section (`null` si le libellé convient). */
async function labelProblem(
  page: Page,
  where: string,
  label: string,
  id: string,
  html: string | null,
): Promise<string | null> {
  if (id === 'top') {
    return null;
  }
  const titles = await titlesOf(page, id, html);
  if (titles.section === null || labelMatchesSection(label, titles.section) !== false) {
    return null;
  }
  // Lien vers une autre page qui la nomme (fil d'Ariane « Nos hébergements » → #chambres, comme
  // le template) : l'ancre place seulement sur la bonne partie de la page.
  if (html && labelMatchesSection(label, titles.page)) {
    return null;
  }
  return `${where} : le libellé ne désigne pas la section #${id} (« ${titles.section} »)`;
}

/** Problèmes des liens d'une page (liste vide : tout est bon). */
async function checkPage(page: Page, request: APIRequestContext, path: string): Promise<string[]> {
  await openReady(page, path);
  const lang = langOf(path);
  const origin = new URL(page.url()).origin;
  const ids = new Set(
    await page.evaluate(() => [...document.querySelectorAll('[id]')].map((element) => element.id)),
  );
  const problems: string[] = [];
  for (const link of await collectLinks(page)) {
    const where = `${path} [${link.zone}] « ${link.text} » → ${link.href}`;
    if (/^(tel:|mailto:)/.test(link.href)) {
      continue;
    }
    if (link.href.startsWith('#')) {
      const id = link.href.slice(1);
      if (id && id !== 'top' && !ids.has(id)) {
        problems.push(`${where} : ancre absente de la page`);
      } else if (id) {
        const problem = await labelProblem(page, where, link.text, id, null);
        if (problem) {
          problems.push(problem);
        }
      }
      continue;
    }
    const url = new URL(link.absolute);
    if (link.structuredData) {
      // Adresse absolue construite avec SITE_URL (ici l'adresse du site testé).
      if (url.origin !== origin) {
        problems.push(`${where} : autre domaine que le site (${url.origin})`);
        continue;
      }
    } else if (url.origin !== origin) {
      if (!link.newTab) {
        problems.push(`${where} : lien externe sans nouvel onglet`);
      }
      continue;
    }
    if (url.pathname.startsWith('/assets/')) {
      const response = await request.get(url.pathname);
      if (response.status() !== 200) {
        problems.push(`${where} : réponse ${response.status()}`);
      }
      if (url.pathname.endsWith('.pdf') && lang === 'en') {
        // Le menu n'existe qu'en français : le lien le dit.
        if (link.hreflang !== 'fr' || !/\(in French\)/.test(link.text)) {
          problems.push(`${where} : document en français sans hreflang="fr" ni « (in French) »`);
        }
      }
      continue;
    }
    const targetLang = langOf(url.pathname);
    if (link.switcher) {
      const expected = targetLang === lang ? path : equivalentPage(path);
      if (url.pathname !== expected) {
        problems.push(`${where} : bouton de langue, attendu ${expected}`);
      }
    } else if (targetLang !== lang) {
      problems.push(`${where} : change de langue (${lang} → ${targetLang})`);
    }
    const target = await fetchTarget(request, url.pathname + url.search);
    if (target.status !== 200) {
      problems.push(
        `${where} : réponse ${target.status}${target.location ? ` → ${target.location}` : ''}`,
      );
      continue;
    }
    if (/<title>[^<]*(introuvable|not found)/i.test(target.html)) {
      problems.push(`${where} : page « introuvable »`);
    }
    const anchor = url.hash.slice(1);
    if (anchor && anchor !== 'top' && !target.html.includes(`id="${anchor}"`)) {
      problems.push(`${where} : ancre #${anchor} absente de la page cible`);
    } else if (anchor && !link.structuredData) {
      const problem = await labelProblem(page, where, link.text, anchor, target.html);
      if (problem) {
        problems.push(problem);
      }
    }
    const subject = url.searchParams.get('sujet');
    if (subject !== null && !SUBJECTS.includes(subject)) {
      problems.push(`${where} : ?sujet=${subject} inconnu`);
    }
  }
  return [...new Set(problems)];
}

test.describe('Tous les liens de chaque page', () => {
  for (const path of [...FR_PAGES, ...EN_PAGES]) {
    test(path, async ({ page, request }) => {
      test.setTimeout(90_000);
      expect(await checkPage(page, request, path)).toEqual([]);
    });
  }
});

/** Pages qui attendent l'API avant de s'afficher : la première navigation finit plus tard. */
const SLOW_PAGES = [
  '/nos-hebergements/',
  '/contact/',
  '/reservation/',
  '/en/accommodation/',
  '/en/booking/',
];

test.describe('Bouton FR/EN juste dès que la page est utilisable', () => {
  for (const path of SLOW_PAGES) {
    test(path, async ({ page }) => {
      const expected = equivalentPage(path)!;
      // API retenue : la première navigation du navigateur ne peut pas finir pendant le test.
      await page.route(/\/api\//, async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 10_000));
        await route.continue().catch(() => undefined);
      });
      await openReady(page, path);
      const otherLang = langOf(expected);
      const hrefs = await page
        .locator(`.lang a[hreflang="${otherLang}"], .menu__lang a[hreflang="${otherLang}"]`)
        .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
      expect(hrefs).toEqual([expected, expected]);
      await page.locator(`.lang a[hreflang="${otherLang}"]`).click();
      await page.waitForURL((url) => url.pathname === expected);
    });
  }
});

test.describe('Boutons de réservation', () => {
  for (const [path, bookingPath] of [
    ['/', '/reservation/'],
    ['/en/', '/en/booking/'],
  ] as const) {
    test(`panneau « Réserver » (${path})`, async ({ page }) => {
      await openReady(page, path);
      await page.locator('#header [data-open-book]').click();
      await expect(page.locator('#book')).toBeVisible();
      await page.locator('#bookForm [type="submit"]').click();
      await page.waitForURL((url) => url.pathname === bookingPath);
      await expect(page.locator('#book')).not.toBeVisible();
    });

    test(`barre de réservation de l'accueil (${path})`, async ({ page }) => {
      await openReady(page, path);
      await page.locator('#qbAd').selectOption('3');
      await page.locator('.qbook__bar [type="submit"]').click();
      await page.waitForURL(
        (url) => url.pathname === bookingPath && url.searchParams.get('ad') === '3',
      );
    });
  }
});
