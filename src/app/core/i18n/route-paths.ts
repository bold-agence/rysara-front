/**
 * Table des chemins des pages, en français et en anglais : une seule source pour les routes,
 * les liens, le bouton FR/EN (et plus tard les hreflang et le sitemap).
 *
 * Les chemins sont écrits sans « / » au début ni à la fin : le routeur et les liens ajoutent la barre
 * finale (TrailingSlashPathLocationStrategy). Les pages anglaises sont servies sous /en/.
 * Les adresses françaises sont celles du template ; les adresses anglaises sont traduites (les anciennes
 * adresses anglaises du template seront redirigées en 301 par le serveur).
 */
export type Lang = 'fr' | 'en';

export const LANGS: readonly Lang[] = ['fr', 'en'];

export const ROUTE_PATHS = {
  home: { fr: '', en: '' },
  ourHotel: { fr: 'notre-hotel', en: 'our-hotel' },
  accommodations: { fr: 'nos-hebergements', en: 'accommodation' },
  accommodationDetail: { fr: 'accommodation/:slug', en: 'accommodation/:slug' },
  restaurant: { fr: 'restaurant', en: 'restaurant' },
  events: { fr: 'seminaires', en: 'meetings-events' },
  contact: { fr: 'contact', en: 'contact' },
  booking: { fr: 'reservation', en: 'booking' },
  legalNotice: { fr: 'mentions-legales', en: 'legal-notice' },
  terms: { fr: 'conditions-generales', en: 'terms-and-conditions' },
  privacyPolicy: { fr: 'politique-de-confidentialite', en: 'privacy-policy' },
} as const satisfies Record<string, Record<Lang, string>>;

export type RouteKey = keyof typeof ROUTE_PATHS;

/** Paramètres d'une adresse (`:slug` → `studio-ella`). */
export type RouteParams = Readonly<Record<string, string>>;

/** Remplace les paramètres `:nom` d'un chemin ; un paramètre manquant est une erreur de programmation. */
function fillParams(path: string, params: RouteParams): string {
  return path.replace(/:([a-zA-Z]+)/g, (_, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing route parameter "${name}" for path "${path}"`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Chemin d'une page pour le routeur de la langue courante : `/notre-hotel`, `/accommodation/studio-ella`.
 * Sans préfixe de langue (il est porté par <base href>) ; la barre finale est ajoutée par la stratégie
 * d'adresses.
 */
export function routerPath(key: RouteKey, lang: Lang, params: RouteParams = {}): string {
  return '/' + fillParams(ROUTE_PATHS[key][lang], params);
}

/**
 * Adresse complète d'une page, préfixe de langue et barre finale compris : `/notre-hotel/`,
 * `/en/our-hotel/`, `/en/`. Sert aux liens vers l'autre langue (autre application, rechargement complet).
 */
export function absolutePath(key: RouteKey, lang: Lang, params: RouteParams = {}): string {
  const path = fillParams(ROUTE_PATHS[key][lang], params);
  const prefix = lang === 'en' ? '/en/' : '/';
  return path ? `${prefix}${path}/` : prefix;
}

/**
 * Page de la table qui correspond à un chemin de la langue courante (sans préfixe de langue, barres,
 * paramètres d'adresse et ancre ignorés) : `/notre-hotel/` → `ourHotel`. `null` si aucune page ne
 * correspond. Sert avant la fin de la première navigation, quand le routeur ne connaît pas encore la
 * page affichée.
 */
export function pageFromPath(
  path: string,
  lang: Lang,
): { readonly key: RouteKey; readonly params: RouteParams } | null {
  const clean = path.split(/[?#]/)[0].replace(/^\/+|\/+$/g, '');
  const segments = clean ? clean.split('/') : [];
  for (const key of Object.keys(ROUTE_PATHS) as RouteKey[]) {
    const pattern: string = ROUTE_PATHS[key][lang];
    const parts = pattern ? pattern.split('/') : [];
    if (parts.length !== segments.length) {
      continue;
    }
    const params: Record<string, string> = {};
    const matches = parts.every((part, index) => {
      if (!part.startsWith(':')) {
        return part === segments[index];
      }
      try {
        params[part.slice(1)] = decodeURIComponent(segments[index]);
        return true;
      } catch {
        return false;
      }
    });
    if (matches) {
      return { key, params };
    }
  }
  return null;
}

/** Vrai si `value` est une clé de la table (lecture des `data` des routes). */
export function isRouteKey(value: unknown): value is RouteKey {
  return typeof value === 'string' && Object.hasOwn(ROUTE_PATHS, value);
}
