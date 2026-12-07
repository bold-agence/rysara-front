import type { ServerEnvironment } from './environment';
import { accommodationSlugsLoader, buildRobots, buildSitemap } from './seo-files';

const SITE = 'https://www.example.com';

const env: ServerEnvironment = {
  production: true,
  port: 4000,
  apiUrl: 'https://api.example.com/api',
  apiInternalUrl: 'http://127.0.0.1:3000/api',
  siteUrl: SITE,
  allowedHosts: ['www.example.com'],
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('robots.txt', () => {
  it('keeps robots away from the confirmation page and points to the sitemap', () => {
    expect(buildRobots(SITE)).toBe(
      [
        'User-agent: *',
        'Disallow: /confirmation-reservation/',
        'Disallow: /en/booking-confirmation/',
        '',
        `Sitemap: ${SITE}/sitemap.xml`,
        '',
      ].join('\n'),
    );
  });
});

describe('sitemap.xml', () => {
  const sitemap = buildSitemap(SITE, ['studio-test', 'chambre-test']);
  const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);

  it('lists the pages of the template and the accommodations, in both languages', () => {
    expect(locations).toEqual([
      `${SITE}/`,
      `${SITE}/en/`,
      `${SITE}/notre-hotel/`,
      `${SITE}/en/our-hotel/`,
      `${SITE}/nos-hebergements/`,
      `${SITE}/en/accommodation/`,
      `${SITE}/restaurant/`,
      `${SITE}/en/restaurant/`,
      `${SITE}/seminaires/`,
      `${SITE}/en/meetings-events/`,
      `${SITE}/contact/`,
      `${SITE}/en/contact/`,
      `${SITE}/reservation/`,
      `${SITE}/en/booking/`,
      `${SITE}/accommodation/studio-test/`,
      `${SITE}/en/accommodation/studio-test/`,
      `${SITE}/accommodation/chambre-test/`,
      `${SITE}/en/accommodation/chambre-test/`,
    ]);
  });

  it('links each address to its other language and to x-default (French)', () => {
    const entry = sitemap
      .split('\n')
      .find((line) => line.includes(`<loc>${SITE}/en/our-hotel/</loc>`));
    expect(entry).toContain(`hreflang="fr" href="${SITE}/notre-hotel/"`);
    expect(entry).toContain(`hreflang="en" href="${SITE}/en/our-hotel/"`);
    expect(entry).toContain(`hreflang="x-default" href="${SITE}/notre-hotel/"`);
  });

  it('is well-formed XML', () => {
    expect(sitemap.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset')).toBe(true);
    const document = new DOMParser().parseFromString(sitemap, 'application/xml');
    expect(document.querySelector('parsererror')).toBeNull();
    expect(document.getElementsByTagName('url')).toHaveLength(18);
  });
});

describe('accommodationSlugsLoader', () => {
  let time: number;
  beforeEach(() => {
    time = 0;
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  it('asks the internal API address, keeps valid slugs and caches them for 60 seconds', async () => {
    const fetchFn = vi.fn(async () =>
      jsonResponse([{ slug: 'studio-test' }, { slug: '../bad' }, { name: 'no slug' }, null]),
    );
    const load = accommodationSlugsLoader(env, fetchFn as typeof fetch, () => time);
    expect(await load()).toEqual(['studio-test']);
    time += 59_000;
    expect(await load()).toEqual(['studio-test']);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn.mock.calls[0]).toEqual([
      'http://127.0.0.1:3000/api/accommodations',
      expect.anything(),
    ]);
  });

  it('serves the last list when the API fails, and fails when there is none', async () => {
    const fetchFn = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce(jsonResponse([{ slug: 'studio-test' }]))
      .mockResolvedValueOnce(jsonResponse({ code: 'INTERNAL_ERROR' }, 500));
    const load = accommodationSlugsLoader(env, fetchFn as typeof fetch, () => time);
    await expect(load()).rejects.toThrow('fetch failed');
    expect(await load()).toEqual(['studio-test']);
    time += 120_000;
    expect(await load()).toEqual(['studio-test']);
    expect(console.warn).toHaveBeenCalledOnce();
  });
});
