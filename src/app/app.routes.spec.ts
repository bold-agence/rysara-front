import { Route } from '@angular/router';
import { RenderMode } from '@angular/ssr';
import { ROUTE_PATHS, RouteKey } from './core/i18n/route-paths';
import { RouteSeo } from './core/seo/seo.model';
import { serverRoutes } from './app.routes.server';
import { routes } from './app.routes';

const pages = routes[0].children ?? [];
const route = (key: RouteKey): Route | undefined =>
  pages.find((page) => (page.data as { routeKey?: string } | undefined)?.routeKey === key);
const seoOf = (key: RouteKey) => (route(key)!.data as { seo: RouteSeo }).seo;

const PRESENTATION: RouteKey[] = ['ourHotel', 'restaurant', 'events'];
const NOT_INDEXED: RouteKey[] = ['legalNotice', 'terms', 'privacyPolicy', 'bookingConfirmation'];

describe('routes', () => {
  it('declares every presentation page with its path, title and description', () => {
    for (const key of ['home', ...PRESENTATION, ...NOT_INDEXED] as RouteKey[]) {
      const page = route(key);
      expect(page, key).toBeDefined();
      expect(page!.path, key).toBe(ROUTE_PATHS[key].fr);
      expect(typeof page!.title === 'string' && page!.title.length > 0, key).toBe(true);
      expect(seoOf(key).description.length, key).toBeGreaterThan(0);
    }
  });

  it('keeps the legal pages and the confirmation out of search engines', () => {
    for (const key of NOT_INDEXED) {
      expect(seoOf(key).noindex, key).toBe(true);
      expect(seoOf(key).jsonLd, key).toBeUndefined();
    }
  });

  it('gives the indexed presentation pages a breadcrumb with absolute addresses', () => {
    for (const key of PRESENTATION) {
      expect(seoOf(key).noindex, key).toBeUndefined();
      const [breadcrumb] = seoOf(key).jsonLd!({ siteUrl: 'https://www.example.com', lang: 'en' });
      const items = breadcrumb['itemListElement'] as { item: string }[];
      expect(items.map((item) => item.item)).toEqual([
        'https://www.example.com/en/',
        `https://www.example.com/en/${ROUTE_PATHS[key].en}/`,
      ]);
    }
  });

  it('prerenders the fixed pages and renders the home page on demand', () => {
    const mode = (key: RouteKey) =>
      serverRoutes.find((serverRoute) => serverRoute.path === ROUTE_PATHS[key].fr)?.renderMode;
    expect(mode('home')).toBe(RenderMode.Server);
    for (const key of [...PRESENTATION, ...NOT_INDEXED]) {
      expect(mode(key), key).toBe(RenderMode.Prerender);
    }
  });
});
