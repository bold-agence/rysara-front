import {
  ASSETS_CACHE_CONTROL,
  HTML_CACHE_CONTROL,
  IMMUTABLE_CACHE_CONTROL,
  NO_CACHE,
  dropConditionalHeaders,
  setHtmlCacheHeaders,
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

describe('HTML pages', () => {
  it('are never stored and carry no validator', () => {
    const headers = new Headers({
      'Cache-Control': 'no-cache',
      ETag: '"9ac1e98ab62aa98b"',
      'Last-Modified': 'Tue, 08 Dec 2026 10:00:00 GMT',
      'Content-Type': 'text/html;charset=UTF-8',
    });
    setHtmlCacheHeaders(headers);
    expect(headers.get('Cache-Control')).toBe(HTML_CACHE_CONTROL);
    expect(headers.has('ETag')).toBe(false);
    expect(headers.has('Last-Modified')).toBe(false);
    expect(headers.get('Content-Type')).toBe('text/html;charset=UTF-8');
  });

  it('ignore conditional requests, so they never answer 304', () => {
    const headers: Record<string, unknown> = {
      'if-none-match': '"9ac1e98ab62aa98b"',
      'if-modified-since': 'Tue, 08 Dec 2026 10:00:00 GMT',
      accept: 'text/html',
    };
    dropConditionalHeaders(headers);
    expect(headers).toEqual({ accept: 'text/html' });
  });
});
