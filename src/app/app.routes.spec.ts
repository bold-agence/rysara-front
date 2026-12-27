import { Route } from '@angular/router';
import { RenderMode } from '@angular/ssr';
import { ROUTE_PATHS, RouteKey } from './core/i18n/route-paths';
import { RouteSeo } from './core/seo/seo.model';
import { serverRoutes } from './app.routes.server';
import { routes } from './app.routes';
import { extraPricesResolver } from './core/data/extra/extra-prices.resolver';
import { hotelInfoResolver } from './core/data/settings/hotel-info.resolver';

const pages = routes[0].children ?? [];
const route = (key: RouteKey): Route | undefined =>
  pages.find((page) => (page.data as { routeKey?: string } | undefined)?.routeKey === key);
const seoOf = (key: RouteKey) => (route(key)!.data as { seo: RouteSeo }).seo;

const PRESENTATION: RouteKey[] = ['ourHotel', 'restaurant', 'events'];
const NOT_INDEXED: RouteKey[] = ['legalNotice', 'terms', 'privacyPolicy'];
/** Pages indexées avec un fil d'Ariane : présentation et Contact. */
const WITH_BREADCRUMB: RouteKey[] = [...PRESENTATION, 'contact'];

describe('routes', () => {
  it('declares every presentation page with its path, title and description', () => {
    for (const key of ['home', ...WITH_BREADCRUMB, ...NOT_INDEXED] as RouteKey[]) {
      const page = route(key);
      expect(page, key).toBeDefined();
      expect(page!.path, key).toBe(ROUTE_PATHS[key].fr);
      expect(typeof page!.title === 'string' && page!.title.length > 0, key).toBe(true);
      expect(seoOf(key).description.length, key).toBeGreaterThan(0);
    }
  });

  it('keeps the legal pages out of search engines', () => {
    for (const key of NOT_INDEXED) {
      expect(seoOf(key).noindex, key).toBe(true);
      expect(seoOf(key).jsonLd, key).toBeUndefined();
    }
  });

  it('gives the indexed pages a breadcrumb with absolute addresses', () => {
    for (const key of WITH_BREADCRUMB) {
      expect(seoOf(key).noindex, key).toBeUndefined();
      const [breadcrumb] = seoOf(key).jsonLd!({
        siteUrl: 'https://www.example.com',
        lang: 'en',
        hotel: null,
      });
      const items = breadcrumb['itemListElement'] as { item: string }[];
      expect(items.map((item) => item.item)).toEqual([
        'https://www.example.com/en/',
        `https://www.example.com/en/${ROUTE_PATHS[key].en}/`,
      ]);
    }
  });

  it('renders every page on demand: coordinates and amounts come from the API', () => {
    const mode = (key: RouteKey) =>
      serverRoutes.find((serverRoute) => serverRoute.path === ROUTE_PATHS[key].fr)?.renderMode;
    for (const key of Object.keys(ROUTE_PATHS) as RouteKey[]) {
      expect(mode(key), key).toBe(RenderMode.Server);
    }
    expect(
      serverRoutes.some((serverRoute) => serverRoute.renderMode === RenderMode.Prerender),
    ).toBe(false);
    // Montants des services : FAQ de Contact et CGV.
    expect(route('contact')!.resolve).toEqual({ prices: extraPricesResolver });
    expect(route('terms')!.resolve).toEqual({ prices: extraPricesResolver });
  });

  it('reads the hotel coordinates on every navigation, from the root route', () => {
    expect(routes[0].resolve).toEqual({ hotel: hotelInfoResolver });
    expect(routes[0].runGuardsAndResolvers).toBe('always');
  });
});
