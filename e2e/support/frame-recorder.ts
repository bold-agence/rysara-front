/**
 * Enregistreur d'images pour les tests d'ancres (e2e/navigation/anchors.spec.ts).
 *
 * - `recordFrames` : à chaque image peinte (requestAnimationFrame, dans chaque document chargé),
 *   l'adresse, la position de défilement, la part de l'écran que le rideau laisse voir et l'écart
 *   entre la section visée et sa place attendue (sous l'en-tête fixe et, s'il y en a une, sous la
 *   sous-navigation de 54 px, règle du template). Les violations CSP sont relevées aussi.
 * - `filmFrames` : film de l'écran (screencast Chrome) pour la planche jointe au rapport.
 */
import { BrowserContext, Page } from '@playwright/test';

/** Une image peinte. */
export interface Frame {
  /** Heure (ms depuis l'époque Unix), commune à tous les documents. */
  readonly t: number;
  /** Chemin et ancre de l'adresse. */
  readonly path: string;
  readonly y: number;
  /** Part de l'écran visible sous le rideau : 0 (couvert) à 1 (levé). */
  readonly visible: number;
  /** Haut de la section moins sa place attendue (px) ; `null` si la section n'est pas dans la page. */
  readonly offset: number | null;
}

export interface Recording {
  readonly frames: Frame[];
  readonly cspViolations: string[];
}

/** Hauteur de la sous-navigation collante (template). */
const SUBNAV_HEIGHT = 54;

/**
 * Installe l'enregistreur pour la section `anchor` (à appeler avant la première navigation de la page).
 */
export async function recordFrames(page: Page, anchor: string): Promise<Recording> {
  const recording: Recording = { frames: [], cspViolations: [] };
  await page.exposeFunction('__ryFrame', (frame: Frame) => recording.frames.push(frame));
  await page.exposeFunction('__ryCsp', (violation: string) =>
    recording.cspViolations.push(violation),
  );
  await page.addInitScript(
    ({ id, subnavHeight }) => {
      const w = window as unknown as {
        __ryFrame: (frame: unknown) => void;
        __ryCsp: (violation: string) => void;
      };
      document.addEventListener('securitypolicyviolation', (event) =>
        w.__ryCsp(`${event.violatedDirective} ${event.blockedURI || 'inline'}`),
      );
      const visible = (): number => {
        const loader = document.getElementById('loader');
        if (!loader || !document.body) {
          return document.body ? 1 : 0;
        }
        const style = getComputedStyle(loader);
        if (style.display === 'none' || style.visibility === 'hidden' || +style.opacity === 0) {
          return 1;
        }
        if (style.position !== 'fixed') {
          // Écran de chargement sans ses styles : il ne couvre rien.
          return 1;
        }
        const inset = /inset\(([^)]*)\)/.exec(style.clipPath);
        if (!inset) {
          return 0;
        }
        const values = inset[1]
          .split(/\s+round\s+/)[0]
          .trim()
          .split(/\s+/);
        const [top, , bottom = top] = [values[0], values[1] ?? values[0], values[2]];
        const fraction = (value: string, size: number) =>
          value.endsWith('%') ? parseFloat(value) / 100 : parseFloat(value) / size;
        return Math.min(1, fraction(top, innerHeight) + fraction(bottom, innerHeight));
      };
      const offset = (): number | null => {
        const element = document.getElementById(id);
        if (!element) {
          return null;
        }
        const header = document.getElementById('header')?.offsetHeight ?? 0;
        const subnav = document.querySelector('.subnav') ? subnavHeight : 0;
        return Math.round(element.getBoundingClientRect().top - header - subnav);
      };
      const loop = () => {
        try {
          w.__ryFrame({
            t: performance.timeOrigin + performance.now(),
            path: location.pathname + location.hash,
            y: Math.round(scrollY),
            visible: visible(),
            offset: offset(),
          });
        } catch {
          // Document en cours de fermeture.
        }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    },
    { id: anchor, subnavHeight: SUBNAV_HEIGHT },
  );
  return recording;
}

/** Images visibles (rideau au moins en partie levé) sur la page `pathname`, après `since`. */
export function visibleFrames(frames: readonly Frame[], pathname: string, since: number): Frame[] {
  return frames.filter(
    (frame) => frame.t >= since && frame.visible > 0.005 && frame.path.split('#')[0] === pathname,
  );
}

/**
 * Attend que la page `pathname` soit immobile, rideau levé, pendant 40 images peintes après `since`
 * (heure du déclenchement), et, si `leave` est donné, ailleurs qu'à cette position de départ ; échoue
 * au bout de `timeout` ms.
 */
export async function waitForStill(
  page: Page,
  recording: Recording,
  pathname: string,
  { since = 0, leave, timeout = 12_000 }: { since?: number; leave?: number; timeout?: number } = {},
): Promise<Frame> {
  const deadline = Date.now() + timeout;
  for (;;) {
    const last = recording.frames.slice(-40);
    if (
      last.length === 40 &&
      last[0].t >= since &&
      last[0].y !== leave &&
      last.every(
        (frame) =>
          frame.visible === 1 && frame.path.split('#')[0] === pathname && frame.y === last[0].y,
      )
    ) {
      return last[last.length - 1];
    }
    if (Date.now() > deadline) {
      throw new Error(`Page ${pathname} not still after ${timeout} ms`);
    }
    await page.waitForTimeout(100);
  }
}

/** Image du film d'écran. */
export interface FilmFrame {
  readonly t: number;
  readonly y: number;
  readonly data: string;
}

/** Démarre le film de l'écran ; `stop()` l'arrête et renvoie les images. */
export async function filmFrames(
  context: BrowserContext,
  page: Page,
): Promise<{ stop: () => Promise<FilmFrame[]> }> {
  const frames: FilmFrame[] = [];
  const cdp = await context.newCDPSession(page);
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    frames.push({
      t: (metadata.timestamp ?? 0) * 1000,
      y: Math.round(metadata.scrollOffsetY ?? 0),
      data,
    });
    void cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => undefined);
  });
  await cdp.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 50,
    maxWidth: 360,
    maxHeight: 240,
    everyNthFrame: 1,
  });
  return {
    stop: async () => {
      await cdp.send('Page.stopScreencast').catch(() => undefined);
      await cdp.detach().catch(() => undefined);
      return frames;
    },
  };
}

/** Planche du film (image PNG) : chaque image avec son heure relative et sa position. */
export async function contactSheet(
  context: BrowserContext,
  frames: readonly FilmFrame[],
  title: string,
): Promise<Buffer> {
  const start = frames[0]?.t ?? 0;
  const step = Math.max(1, Math.ceil(frames.length / 48));
  const kept = frames.filter((_, index) => index % step === 0);
  const cells = kept
    .map(
      (frame) =>
        `<figure><img src="data:image/jpeg;base64,${frame.data}"><figcaption>` +
        `${Math.round(frame.t - start)} ms · y=${frame.y}</figcaption></figure>`,
    )
    .join('');
  const sheet = await context.newPage();
  await sheet.setViewportSize({ width: 1180, height: 400 });
  await sheet.setContent(
    `<style>body{margin:0;font:11px sans-serif;background:#777}h1{font-size:13px;color:#fff;margin:6px}` +
      `div{display:grid;grid-template-columns:repeat(8,144px);gap:3px;padding:3px}` +
      `figure{margin:0;background:#fff}img{width:144px;display:block}</style>` +
      `<h1>${title}</h1><div>${cells}</div>`,
  );
  const png = await sheet.screenshot({ fullPage: true });
  await sheet.close();
  return png;
}
