/**
 * Durées de cache (en-tête Cache-Control).
 * - Fichiers produits par Angular, dont le nom contient une empreinte (`main-AB12CD34.js`) : 1 an,
 *   jamais revalidés (un nouveau contenu porte un nouveau nom).
 * - Photos, polices et icônes de /assets/ : 7 jours, puis encore 1 jour pendant la revalidation,
 *   comme le template (_headers).
 * - Pages HTML, /config.json : toujours revalidées (`no-cache`), pour qu'une mise en ligne ou un
 *   changement de variable soit vu tout de suite.
 */
export const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable';
export const ASSETS_CACHE_CONTROL = 'public, max-age=604800, stale-while-revalidate=86400';
export const NO_CACHE = 'no-cache';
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
