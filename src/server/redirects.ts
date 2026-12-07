import type { RequestHandler } from 'express';
import { ROUTE_PATHS, RouteKey, absolutePath } from '../app/core/i18n/route-paths';

/**
 * Anciennes adresses du site WordPress (fichier _redirects du template), vers les pages actuelles.
 * Chaque entrée couvre l'adresse et tout ce qui est en dessous (`/contact-us/…`).
 * Les cibles anglaises sont les adresses traduites (pas de redirection en chaîne).
 */
const WORDPRESS_REDIRECTS: readonly (readonly [string, string])[] = [
  ['/contact-us', absolutePath('contact', 'fr')],
  ['/en/contact-us', absolutePath('contact', 'en')],
  ['/accommodation/studios', absolutePath('accommodations', 'fr')],
  ['/en/accommodation/studios', absolutePath('accommodations', 'en')],
  ['/annulation-reservation', absolutePath('home', 'fr')],
  ['/resultats-de-recherche', absolutePath('home', 'fr')],
  ['/page-de-construction', absolutePath('home', 'fr')],
];

/**
 * Anciennes adresses anglaises du template, en français sous /en/ (`/en/notre-hotel/`), vers les
 * adresses traduites (`/en/our-hotel/`). Déduites de la table des chemins.
 */
function englishLegacyRedirects(): (readonly [string, string])[] {
  return (Object.keys(ROUTE_PATHS) as RouteKey[])
    .filter((key) => !ROUTE_PATHS[key].fr.includes(':'))
    .filter((key) => ROUTE_PATHS[key].fr !== ROUTE_PATHS[key].en)
    .map((key) => [`/en/${ROUTE_PATHS[key].fr}`, absolutePath(key, 'en')] as const);
}

const LEGACY_REDIRECTS = [...WORDPRESS_REDIRECTS, ...englishLegacyRedirects()];

/** Nouvelle adresse d'une ancienne adresse, ou null. */
export function legacyRedirectTarget(pathname: string): string | null {
  const path = pathname.toLowerCase().replace(/\/+$/, '');
  for (const [from, to] of LEGACY_REDIRECTS) {
    if (path === from || path.startsWith(`${from}/`)) {
      return to;
    }
  }
  return null;
}

/**
 * Adresse avec barre finale pour une page (`/notre-hotel` → `/notre-hotel/`), ou null si l'adresse
 * en a déjà une ou désigne un fichier (`/config.json`, `/assets/logo.svg`).
 */
export function trailingSlashTarget(pathname: string): string | null {
  if (pathname.endsWith('/')) {
    return null;
  }
  const lastSegment = pathname.slice(pathname.lastIndexOf('/') + 1);
  return lastSegment.includes('.') ? null : `${pathname}/`;
}

/** Requête GET ou HEAD : seules celles-ci sont redirigées. */
function isRead(method: string): boolean {
  return method === 'GET' || method === 'HEAD';
}

/** Partie « ?… » de l'adresse demandée, gardée telle quelle. */
function queryOf(originalUrl: string): string {
  const index = originalUrl.indexOf('?');
  return index >= 0 ? originalUrl.slice(index) : '';
}

/** 301 des anciennes adresses (WordPress, adresses anglaises du template). */
export const legacyRedirects: RequestHandler = (request, response, next) => {
  const target = isRead(request.method) ? legacyRedirectTarget(request.path) : null;
  if (target) {
    response.redirect(301, target + queryOf(request.originalUrl));
    return;
  }
  next();
};

/** 301 vers l'adresse avec barre finale, la seule forme des adresses du site. */
export const trailingSlashRedirect: RequestHandler = (request, response, next) => {
  const target = isRead(request.method) ? trailingSlashTarget(request.path) : null;
  if (target) {
    response.redirect(301, target + queryOf(request.originalUrl));
    return;
  }
  next();
};
