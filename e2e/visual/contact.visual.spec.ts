/**
 * Page Contact : états du formulaire et de la FAQ, comparés au template, en français et en anglais,
 * aux trois tailles d'écran (la page entière est dans pages.visual.spec.ts) :
 * - champs à compléter (envoi du formulaire vide : champs signalés, message, focus sur le nom) ;
 * - message reçu (« Message reçu » recouvre le formulaire) : site, réponse de l'API simulée (aucun
 *   envoi réel) ; template, bloc affiché directement, sans sa note de maquette ;
 * - question « navette » ouverte.
 *
 * Mêmes réglages que pages.visual.spec.ts (mouvements réduits, éléments fixes masqués). Capture de
 * la zone concernée seulement.
 */
import { Locator, Page, expect, test } from '@playwright/test';
import { Source, ViewportName } from '../support/viewports';

const PATHS = { fr: '/contact/', en: '/en/contact/' } as const;

/**
 * Éléments qui ne font pas partie de la capture : éléments fixes, en-tête compris (il recouvrirait
 * la zone pendant la capture ; son logo est rendu visible par sa propre règle, d'où `.header *`).
 * La note « Maquette » du template (non reprise) est retirée : elle décalerait le texte centré.
 */
const COMMON_STYLE =
  '.header, .header *, .reserve-bar, .to-top { visibility: hidden !important; } ' +
  '.res-note { display: none !important; }';

async function openContact(page: Page, path: string): Promise<void> {
  await page.goto(path, { waitUntil: 'load' });
  await page.waitForFunction(() => document.body.classList.contains('ready'));
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.addStyleTag({ content: COMMON_STYLE });
  // Site : formulaire hydraté (Angular retire alors l'attribut `ngh` du rendu serveur).
  await page.locator('#contactForm:not([ngh])').waitFor({ state: 'attached' });
}

interface StateCase {
  readonly name: string;
  /** Met la page dans l'état voulu, renvoie la zone photographiée. */
  readonly prepare: (page: Page, source: Source) => Promise<Locator>;
}

const STATES: readonly StateCase[] = [
  {
    name: 'form-errors',
    prepare: async (page) => {
      await page.locator('#contactForm [type=submit]').click();
      await expect(page.locator('#cErr')).not.toBeEmpty();
      return page.locator('#contactForm');
    },
  },
  {
    name: 'form-done',
    prepare: async (page, source) => {
      if (source === 'template') {
        await page.evaluate(() => {
          document.querySelector<HTMLElement>('#cDone')!.hidden = false;
        });
      } else {
        await page.route(/\/api\/messages$/, (route) =>
          route.fulfill({ status: 201, json: { received: true } }),
        );
        await page.fill('#cName', 'Awa Essai');
        await page.fill('#cMail', 'awa.essai@example.com');
        await page.selectOption('#cSubject', 'STAY');
        await page.fill('#cMsg', 'Message de test automatique, à ignorer.');
        await page.locator('#contactForm [type=submit]').click();
        await expect(page.locator('#cDoneTitle')).toBeFocused();
      }
      await expect(page.locator('#cDone')).toBeVisible();
      return page.locator('#contactForm');
    },
  },
  {
    name: 'faq-open',
    prepare: async (page) => {
      const item = page.locator('.faq__item').nth(6);
      await item.locator('summary').click();
      await expect(item).toHaveAttribute('open', '');
      await page.mouse.move(0, 0);
      return page.locator('#faq');
    },
  },
];

for (const lang of ['fr', 'en'] as const) {
  test.describe(`Contact (${lang})`, () => {
    for (const state of STATES) {
      test(state.name, async ({ page }, testInfo) => {
        const { source, viewport } = testInfo.project.metadata as {
          source: Source;
          viewport: ViewportName;
        };
        await openContact(page, PATHS[lang]);
        const zone = await state.prepare(page, source);
        await zone.scrollIntoViewIfNeeded();
        await page.waitForTimeout(700);
        await expect(zone).toHaveScreenshot(`contact-${lang}-${viewport}-${state.name}.png`);
      });
    }
  });
}
