/**
 * Durées de cache (en-tête Cache-Control).
 * - Fichiers produits par Angular, dont le nom contient une empreinte (`main-AB12CD34.js`) : 1 an,
 *   jamais revalidés (un nouveau contenu porte un nouveau nom).
 * - Photos, polices et icônes de /assets/ : 7 jours, puis encore 1 jour pendant la revalidation,
 *   comme le template (_headers).
 * - /config.json : toujours revalidé (`no-cache`), pour qu'un changement de variable soit vu tout de
 *   suite.
 * - Pages HTML : jamais gardées (`no-store`), ni ETag ni Last-Modified. Chaque page porte le nonce CSP
 *   de sa requête : une réponse 304 ferait réutiliser l'ancien HTML (ancien nonce) avec la nouvelle CSP
 *   (nouveau nonce), et le navigateur bloquerait alors tous les styles et scripts de la page.
 */
export const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable';
export const ASSETS_CACHE_CONTROL = 'public, max-age=604800, stale-while-revalidate=86400';
export const NO_CACHE = 'no-cache';
export const HTML_CACHE_CONTROL = 'no-store';
/** robots.txt et sitemap.xml : une heure. */
export const SEO_FILES_CACHE_CONTROL = 'public, max-age=3600';

/** Empreinte ajoutée par la construction : 8 caractères (lettres, chiffres, `_`, `-`) avant l'extension. */
const HASHED_FILE = /-[A-Za-z0-9_-]{8}\.(?:js|mjs|css)$/;

/** Cache-Control d'un fichier servi depuis dist/…/browser, d'après son chemin d'adresse. */
export function staticCacheControl(urlPath: string): string {
  if (HASHED_FILE.test(urlPath)) {
    return IMMUTABLE_CACHE_CONTROL;
  }
  if (urlPath.startsWith('/assets/')) {
    return ASSETS_CACHE_CONTROL;
  }
  return NO_CACHE;
}

/** En-têtes de requête conditionnelle : ignorés pour les pages, qui ne répondent jamais 304. */
const CONDITIONAL_REQUEST_HEADERS = [
  'if-none-match',
  'if-modified-since',
  'if-match',
  'if-unmodified-since',
  'if-range',
] as const;

/** Retire les en-têtes conditionnels d'une requête avant le rendu Angular. */
export function dropConditionalHeaders(headers: Record<string, unknown>): void {
  for (const name of CONDITIONAL_REQUEST_HEADERS) {
    delete headers[name];
  }
}

/** En-têtes de cache d'une page HTML rendue (pré-rendue ou rendue à la demande). */
export function setHtmlCacheHeaders(headers: Headers): void {
  headers.set('Cache-Control', HTML_CACHE_CONTROL);
  headers.delete('ETag');
  headers.delete('Last-Modified');
}
