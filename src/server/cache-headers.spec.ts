import {
  ASSETS_CACHE_CONTROL,
  IMMUTABLE_CACHE_CONTROL,
  NO_CACHE,
  staticCacheControl,
} from './cache-headers';

describe('staticCacheControl', () => {
  it.each([
    '/main-AB12CD34.js',
    '/chunk-C_LJpa15.js',
    '/styles-H3TLNS2Y.css',
    '/polyfills-x-Y_z123.js',
  ])('keeps the fingerprinted file %s for a year', (path) => {
    expect(staticCacheControl(path)).toBe(IMMUTABLE_CACHE_CONTROL);
  });

  it('keeps photos, fonts and icons for a week', () => {
    expect(staticCacheControl('/assets/facade.webp')).toBe(ASSETS_CACHE_CONTROL);
    expect(staticCacheControl('/assets/fonts/bodoni-moda.woff2')).toBe(ASSETS_CACHE_CONTROL);
  });

  it('revalidates everything else', () => {
    for (const path of ['/favicon.ico', '/main.js', '/site.webmanifest', '/media/x-short.js']) {
      expect(staticCacheControl(path)).toBe(NO_CACHE);
    }
  });
});
