import { LANGS, ROUTE_PATHS, RouteKey, absolutePath, isRouteKey, routerPath } from './route-paths';

describe('route-paths', () => {
  it('builds router paths without language prefix', () => {
    expect(routerPath('home', 'fr')).toBe('/');
    expect(routerPath('ourHotel', 'fr')).toBe('/notre-hotel');
    expect(routerPath('ourHotel', 'en')).toBe('/our-hotel');
    expect(routerPath('accommodationDetail', 'en', { slug: 'studio-ella' })).toBe(
      '/accommodation/studio-ella',
    );
  });

  it('builds absolute paths with language prefix and trailing slash', () => {
    expect(absolutePath('home', 'fr')).toBe('/');
    expect(absolutePath('home', 'en')).toBe('/en/');
    expect(absolutePath('events', 'fr')).toBe('/seminaires/');
    expect(absolutePath('events', 'en')).toBe('/en/meetings-events/');
    expect(absolutePath('accommodationDetail', 'fr', { slug: 'suite-junior' })).toBe(
      '/accommodation/suite-junior/',
    );
  });

  it('encodes parameters and rejects a missing one', () => {
    expect(routerPath('accommodationDetail', 'fr', { slug: 'a b' })).toBe('/accommodation/a%20b');
    expect(() => routerPath('accommodationDetail', 'fr')).toThrowError(/slug/);
  });

  it('recognises route keys only', () => {
    expect(isRouteKey('booking')).toBe(true);
    expect(isRouteKey('toString')).toBe(false);
    expect(isRouteKey(42)).toBe(false);
  });

  it('has unique paths in each language', () => {
    for (const lang of LANGS) {
      const paths = (Object.keys(ROUTE_PATHS) as RouteKey[]).map((key) => ROUTE_PATHS[key][lang]);
      expect(new Set(paths).size).toBe(paths.length);
    }
  });

  it('uses lowercase ASCII paths without slashes at the ends', () => {
    for (const key of Object.keys(ROUTE_PATHS) as RouteKey[]) {
      for (const lang of LANGS) {
        expect(ROUTE_PATHS[key][lang]).toMatch(/^([a-z0-9-]+(\/(:[a-zA-Z]+|[a-z0-9-]+))*)?$/);
      }
    }
  });
});
