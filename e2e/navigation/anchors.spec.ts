/**
 * Liens d'ancre, image par image (projet `anchors`) : le site, comparé au template.
 *
 * Parcours (liens « Notre histoire », « Notre équipe » et « FAQ » du pied de page, en français et en
 * anglais ; « Notre équipe », dernière section de la page, sur le site seulement) :
 * - autre page : le rideau tombe, la page s'ouvre déjà sur la section, puis le rideau se lève ;
 * - même page : glissade douce (Lenis) jusqu'à la section ;
 * - retour arrière vers une adresse avec ancre, rechargement avec ancre ;
 * - chacun aussi avec moins d'animations demandées : aucune animation, arrivée directe.
 * À chaque image peinte (support/frame-recorder.ts) : position, part de l'écran laissée visible par
 * le rideau, et écart entre la section et sa place (sous l'en-tête et, s'il y en a une, sous la
 * sous-navigation, règle du template). Sur le site :
 * - aucune image visible ne montre la page ailleurs que sur la section (ni le haut de la page, ni
 *   un saut après le lever du rideau) ; à la fin, la section est à sa place (± 2 px) ;
 * - même page : glissade (au moins 10 positions, sans retour en arrière ni dépassement) ; avec moins
 *   d'animations, un seul saut ;
 * - aucune violation de la CSP, page rechargée servie en 200 (jamais 304).
 * Le template passe les mêmes parcours : ses mesures sont jointes au rapport (annotations), sans
 * condition. La planche du film de l'écran (site et template) est jointe à chaque test.
 * Balayage des largeurs (320 à 2560 px) : arrivée sur une autre page et ouverture directe.
 *
 * Lancement : `npm run build`, puis `npx playwright test --project=anchors` (API locale API_URL,
 * lancée avec SITE_URL=http://localhost:4000).
 */
import { BrowserContext, Page, TestInfo, expect, test } from '@playwright/test';
import {
  Frame,
  Recording,
  contactSheet,
  filmFrames,
  recordFrames,
  visibleFrames,
  waitForStill,
} from '../support/frame-recorder';
import { BASE_URLS, Source } from '../support/viewports';

type Lang = 'fr' | 'en';
type Scenario = 'other' | 'same' | 'back' | 'reload';

interface AnchorCase {
  readonly name: string;
  readonly anchor: string;
  readonly lang: Lang;
  /** Page de départ et page de la section, pour chaque source. */
  readonly from: Record<Source, string>;
  readonly to: Record<Source, string>;
  /** Section sans ancre dans le template : le site seulement. */
  readonly siteOnly?: boolean;
}

const CASES: readonly AnchorCase[] = [
  {
    name: 'histoire-fr',
    anchor: 'histoire',
    lang: 'fr',
    from: { site: '/', template: '/' },
    to: { site: '/notre-hotel/', template: '/notre-hotel/' },
  },
  {
    name: 'histoire-en',
    anchor: 'histoire',
    lang: 'en',
    from: { site: '/en/', template: '/en/' },
    to: { site: '/en/our-hotel/', template: '/en/notre-hotel/' },
  },
  {
    name: 'faq-fr',
    anchor: 'faq',
    lang: 'fr',
    from: { site: '/', template: '/' },
    to: { site: '/contact/', template: '/contact/' },
  },
  {
    // « Notre équipe » : dernière section de la page (le template envoie vers #bienvenue).
    name: 'equipe-fr',
    anchor: 'equipe',
    lang: 'fr',
    from: { site: '/', template: '/' },
    to: { site: '/notre-hotel/', template: '/notre-hotel/' },
    siteOnly: true,
  },
  {
    name: 'equipe-en',
    anchor: 'equipe',
    lang: 'en',
    from: { site: '/en/', template: '/en/' },
    to: { site: '/en/our-hotel/', template: '/en/notre-hotel/' },
    siteOnly: true,
  },
];

const SCENARIOS: readonly Scenario[] = ['other', 'same', 'back', 'reload'];

/** Écart toléré (px) entre la section et sa place. */
const TOLERANCE = 2;

/** Mesures d'un parcours. */
interface Measure {
  /** Images visibles de la page de la section, après le déclenchement. */
  readonly visible: Frame[];
  /** Images visibles où la section n'est pas à sa place. */
  readonly misplaced: Frame[];
  readonly final: Frame;
  readonly cspViolations: string[];
  readonly reloadStatus: number | null;
}

const ready = (page: Page) =>
  page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 20_000 });

/** Lien du pied de page vers la section (ou vers une autre page, sans ancre). */
const footerLink = (page: Page, anchor: string | null, pathEnd?: string) =>
  anchor
    ? page.locator(`footer a[href*="#${anchor}"]`).first()
    : page.locator(`footer a[href$="${pathEnd}"]`).first();

async function run(
  context: BrowserContext,
  page: Page,
  source: Source,
  anchorCase: AnchorCase,
  scenario: Scenario,
): Promise<{ measure: Measure; sheet: Buffer }> {
  const base = BASE_URLS[source];
  const target = anchorCase.to[source];
  const recording: Recording = await recordFrames(page, anchorCase.anchor);
  let reloadStatus: number | null = null;

  // Mise en place.
  if (scenario === 'other') {
    await page.goto(base + anchorCase.from[source], { waitUntil: 'load' });
  } else if (scenario === 'same') {
    await page.goto(base + target, { waitUntil: 'load' });
  } else {
    await page.goto(`${base}${target}#${anchorCase.anchor}`, { waitUntil: 'load' });
  }
  await ready(page);
  if (scenario === 'back') {
    await waitForStill(page, recording, target);
    // Vers une autre page (Restaurant), puis retour arrière.
    await footerLink(page, null, 'restaurant/').click();
    await page.waitForURL((url) => url.pathname.endsWith('restaurant/'));
    await ready(page);
  }
  if (scenario === 'other' || scenario === 'same') {
    // Au milieu de l'écran : ni la barre « Réserver » ni le bas de l'écran ne le cachent, et le clic
    // ne fait pas défiler la page.
    await footerLink(page, anchorCase.anchor).evaluate((link) =>
      link.scrollIntoView({ block: 'center' }),
    );
  }
  const settledPath = new URL(page.url()).pathname;
  await waitForStill(page, recording, settledPath, { since: Date.now() });
  const startY = recording.frames.at(-1)!.y;

  // Déclenchement, filmé.
  const film = await filmFrames(context, page);
  const since = Date.now();
  if (scenario === 'other' || scenario === 'same') {
    await footerLink(page, anchorCase.anchor).click();
  } else if (scenario === 'back') {
    await page.goBack({ waitUntil: 'commit' });
  } else {
    const response = await page.reload({ waitUntil: 'commit' });
    reloadStatus = response?.status() ?? null;
  }
  const final = await waitForStill(page, recording, target, {
    since,
    leave: scenario === 'same' ? startY : undefined,
  });
  const frames = await film.stop();
  const visible = visibleFrames(recording.frames, target, since).filter(
    // Image sans la section : l'ancienne page, encore affichée pendant que le rideau tombe.
    (frame) => frame.offset !== null,
  );
  const misplaced =
    scenario === 'same' ? [] : visible.filter((frame) => Math.abs(frame.offset!) > TOLERANCE);
  const sheet = await contactSheet(
    context,
    frames,
    `${source} · ${anchorCase.name} · ${scenario} · ${test.info().title}`,
  );
  return {
    measure: {
      visible,
      misplaced,
      final,
      cspViolations: recording.cspViolations,
      reloadStatus,
    },
    sheet,
  };
}

function summary(measure: Measure): string {
  const worst = measure.misplaced.reduce((max, frame) => Math.max(max, Math.abs(frame.offset!)), 0);
  const positions = new Set(measure.visible.map((frame) => frame.y)).size;
  return (
    `${measure.visible.length} images visibles, ${positions} positions, ` +
    `${measure.misplaced.length} hors place (écart max ${worst} px), ` +
    `écart final ${measure.final.offset} px`
  );
}

/** Conditions sur le site. */
function expectSite(measure: Measure, scenario: Scenario, reduced: boolean): void {
  expect(measure.cspViolations, 'violations CSP').toEqual([]);
  if (scenario === 'reload') {
    expect(measure.reloadStatus, 'page rechargée').toBe(200);
  }
  expect(measure.visible.length, 'images visibles de la page').toBeGreaterThan(0);
  expect(
    measure.misplaced.map((frame) => `y=${frame.y} écart=${frame.offset} visible=${frame.visible}`),
    'images visibles hors de la section',
  ).toEqual([]);
  expect(Math.abs(measure.final.offset ?? Infinity), 'section à sa place').toBeLessThanOrEqual(
    TOLERANCE,
  );
  if (scenario !== 'same') {
    return;
  }
  const positions = measure.visible.map((frame) => frame.y);
  const distinct = new Set(positions);
  if (reduced) {
    // Un seul saut : la position de départ, puis l'arrivée, sans position intermédiaire.
    expect([...distinct], 'un seul saut').toEqual(
      distinct.size === 1 ? [measure.final.y] : [positions[0], measure.final.y],
    );
    return;
  }
  expect(distinct.size, 'glissade').toBeGreaterThanOrEqual(10);
  const direction = Math.sign(measure.final.y - positions[0]);
  const backwards = positions.flatMap((y, i) =>
    i > 0 && (y - positions[i - 1]) * direction < -1 ? [`${positions[i - 1]} → ${y}`] : [],
  );
  expect(backwards, `sans retour en arrière (positions : ${positions.join(' ')})`).toEqual([]);
  const overshoot = positions.some((y) => (y - measure.final.y) * direction > TOLERANCE);
  expect(overshoot, 'sans dépassement').toBe(false);
}

async function compare(
  browser: import('@playwright/test').Browser,
  testInfo: TestInfo,
  anchorCase: AnchorCase,
  scenario: Scenario,
  reduced: boolean,
): Promise<void> {
  const results: Partial<Record<Source, Measure>> = {};
  if (anchorCase.siteOnly) {
    testInfo.annotations.push({ type: 'template', description: 'pas d’ancre sur cette section' });
  }
  const sources: readonly Source[] = anchorCase.siteOnly ? ['site'] : ['template', 'site'];
  for (const source of sources) {
    const context = await browser.newContext({
      viewport: testInfo.project.use.viewport ?? undefined,
      reducedMotion: reduced ? 'reduce' : 'no-preference',
      bypassCSP: false,
    });
    const page = await context.newPage();
    try {
      const { measure, sheet } = await run(context, page, source, anchorCase, scenario);
      results[source] = measure;
      await testInfo.attach(`${source}-film.png`, { body: sheet, contentType: 'image/png' });
      testInfo.annotations.push({ type: source, description: summary(measure) });
    } finally {
      await context.close();
    }
  }
  expectSite(results.site!, scenario, reduced);
}

for (const reduced of [false, true]) {
  test.describe(reduced ? 'Moins d’animations' : 'Animations', () => {
    for (const anchorCase of CASES) {
      for (const scenario of SCENARIOS) {
        test(`${anchorCase.name} · ${scenario}`, async ({ browser }, testInfo) => {
          test.setTimeout(90_000);
          await compare(browser, testInfo, anchorCase, scenario, reduced);
        });
      }
    }
  });
}

/** Balayage des largeurs : la section arrive à sa place, sans image visible ailleurs. */
const WIDTHS = [320, 375, 480, 640, 768, 900, 1024, 1280, 1440, 1680, 1920, 2240, 2560];

test.describe('Largeurs de 320 à 2560 px', () => {
  for (const width of WIDTHS) {
    for (const scenario of ['other', 'reload'] as const) {
      test(`${width} px · histoire-fr · ${scenario}`, async ({ browser }, testInfo) => {
        test.setTimeout(60_000);
        const context = await browser.newContext({
          viewport: { width, height: 900 },
          reducedMotion: 'no-preference',
          bypassCSP: false,
        });
        const page = await context.newPage();
        try {
          const { measure, sheet } = await run(context, page, 'site', CASES[0], scenario);
          await testInfo.attach('site-film.png', { body: sheet, contentType: 'image/png' });
          testInfo.annotations.push({ type: 'site', description: summary(measure) });
          expectSite(measure, scenario, false);
        } finally {
          await context.close();
        }
      });
    }
  }
});
