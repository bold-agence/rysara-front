import type { RequestHandler } from 'express';
import { LANGS, RouteKey, absolutePath } from '../app/core/i18n/route-paths';
import { SEO_FILES_CACHE_CONTROL } from './cache-headers';
import type { ServerEnvironment } from './environment';

/** Pages indexées du sitemap (comme celui du template), en plus des fiches des hébergements. */
export const SITEMAP_PAGES: readonly RouteKey[] = [
  'home',
  'ourHotel',
  'accommodations',
  'restaurant',
  'events',
  'contact',
  'booking',
];

/** Pages que les robots ne visitent pas : la confirmation d'une demande. */
const ROBOTS_DISALLOWED: readonly RouteKey[] = ['bookingConfirmation'];

/** Durée pendant laquelle la liste des hébergements est resservie sans appeler l'API. */
const SLUGS_TTL_MS = 60_000;
const API_TIMEOUT_MS = 5_000;
const SLUG = /^[a-z0-9-]+$/;

export function buildRobots(siteUrl: string): string {
  const disallowed = ROBOTS_DISALLOWED.flatMap((key) =>
    LANGS.map((lang) => `Disallow: ${absolutePath(key, lang)}`),
  );
  return ['User-agent: *', ...disallowed, '', `Sitemap: ${siteUrl}/sitemap.xml`, ''].join('\n');
}

/** Sitemap avec les liens entre langues (fr, en, x-default vers le français). */
export function buildSitemap(siteUrl: string, accommodationSlugs: readonly string[]): string {
  const pages: { key: RouteKey; params: Record<string, string> }[] = [
    ...SITEMAP_PAGES.map((key) => ({ key, params: {} })),
    ...accommodationSlugs.map((slug) => ({
      key: 'accommodationDetail' as const,
      params: { slug },
    })),
  ];
  const urls = pages.flatMap(({ key, params }) => {
    const fr = siteUrl + absolutePath(key, 'fr', params);
    const en = siteUrl + absolutePath(key, 'en', params);
    const links = [
      `<xhtml:link rel="alternate" hreflang="fr" href="${escapeXml(fr)}"/>`,
      `<xhtml:link rel="alternate" hreflang="en" href="${escapeXml(en)}"/>`,
      `<xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(fr)}"/>`,
    ].join('');
    return [fr, en].map((loc) => `  <url><loc>${escapeXml(loc)}</loc>${links}</url>`);
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

/**
 * Slugs des hébergements en ligne, lus dans l'API par le serveur. Gardés 60 s ; si l'API tombe, la
 * dernière liste valide est resservie.
 */
export function accommodationSlugsLoader(
  env: ServerEnvironment,
  fetchFn: typeof fetch = fetch,
  now: () => number = Date.now,
): () => Promise<string[]> {
  let cached: { slugs: string[]; at: number } | null = null;
  const url = `${env.apiInternalUrl ?? env.apiUrl}/accommodations`;
  return async () => {
    if (cached && now() - cached.at < SLUGS_TTL_MS) {
      return cached.slugs;
    }
    try {
      const response = await fetchFn(url, { signal: AbortSignal.timeout(API_TIMEOUT_MS) });
      if (!response.ok) {
        throw new Error(`API answered ${response.status}`);
      }
      const body: unknown = await response.json();
      const slugs = (Array.isArray(body) ? body : [])
        .map((item: unknown) => (item as { slug?: unknown } | null)?.slug)
        .filter((slug): slug is string => typeof slug === 'string' && SLUG.test(slug));
      cached = { slugs, at: now() };
      return slugs;
    } catch (error) {
      if (cached) {
        console.warn(`Sitemap: API unavailable, serving cached accommodations (${String(error)})`);
        return cached.slugs;
      }
      throw error;
    }
  };
}

export function robotsRoute(env: ServerEnvironment): RequestHandler {
  const body = buildRobots(env.siteUrl);
  return (_request, response) => {
    response.type('text/plain').setHeader('Cache-Control', SEO_FILES_CACHE_CONTROL).send(body);
  };
}

/** Sitemap ; 503 (à réessayer) si l'API n'a jamais répondu depuis le démarrage. */
export function sitemapRoute(
  env: ServerEnvironment,
  loadSlugs = accommodationSlugsLoader(env),
): RequestHandler {
  return (_request, response) => {
    loadSlugs()
      .then((slugs) => {
        response
          .type('application/xml')
          .setHeader('Cache-Control', SEO_FILES_CACHE_CONTROL)
          .send(buildSitemap(env.siteUrl, slugs));
      })
      .catch((error: unknown) => {
        console.error(`Sitemap: API unavailable (${String(error)})`);
        response
          .status(503)
          .setHeader('Retry-After', '120')
          .type('text/plain')
          .send('Sitemap temporarily unavailable');
      });
  };
}
