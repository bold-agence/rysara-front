import { randomBytes } from 'node:crypto';
import type { RequestHandler } from 'express';
import type { ServerEnvironment } from './environment';

/**
 * Marqueur du nonce CSP dans src/index.html (`<ry-root ngCspNonce="…">`). Angular l'ajoute à ses
 * styles et scripts en ligne, la construction à ceux du CSS critique (Beasties) ; le serveur le
 * remplace dans chaque page par un nonce tiré au hasard pour la requête.
 */
export const CSP_NONCE_PLACEHOLDER = 'RYCSPNONCEPLACEHOLDER';

/** Nonce de la requête, rangé ici par le middleware. */
export const CSP_NONCE_LOCAL = 'cspNonce';

/**
 * Politique de sécurité du contenu :
 * - scripts : seulement ceux du site, et les scripts en ligne d'Angular porteurs du nonce ;
 * - éléments <style> et feuilles : ceux du site et ceux porteurs du nonce (styles des composants,
 *   CSS critique) ; attributs style="…" permis (positions calculées par les composants) ;
 * - images et polices du site, appels réseau vers le site et l'API seulement ;
 * - ni cadre, ni plugin, ni formulaire vers un autre site.
 */
export function contentSecurityPolicy(nonce: string, env: ServerEnvironment): string {
  const apiOrigin = new URL(env.apiUrl).origin;
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'`,
    `style-src 'self' 'nonce-${nonce}'`,
    `style-src-elem 'self' 'nonce-${nonce}'`,
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self' ${apiOrigin}`,
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  if (env.production) {
    directives.push('upgrade-insecure-requests');
  }
  return directives.join('; ');
}

/** Fonctions du navigateur dont le site n'a pas besoin, refusées aussi aux contenus intégrés. */
export const PERMISSIONS_POLICY = [
  'accelerometer=()',
  'autoplay=()',
  'camera=()',
  'display-capture=()',
  'geolocation=()',
  'gyroscope=()',
  'magnetometer=()',
  'microphone=()',
  'midi=()',
  'payment=()',
  'usb=()',
  'browsing-topics=()',
].join(', ');

/** En-têtes de sécurité de toutes les réponses. HSTS seulement en production (HTTPS). */
export function securityHeaders(env: ServerEnvironment): RequestHandler {
  return (_request, response, next) => {
    const nonce = randomBytes(16).toString('base64');
    response.locals[CSP_NONCE_LOCAL] = nonce;
    response.setHeader('Content-Security-Policy', contentSecurityPolicy(nonce, env));
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    response.setHeader('X-Frame-Options', 'DENY');
    response.setHeader('Permissions-Policy', PERMISSIONS_POLICY);
    response.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    if (env.production) {
      // Sans includeSubDomains ni preload tant que les domaines de production ne sont pas décidés.
      response.setHeader('Strict-Transport-Security', 'max-age=31536000');
    }
    next();
  };
}

/** Remplace le marqueur par le nonce de la requête dans une page HTML. */
export function injectNonce(html: string, nonce: string): string {
  return html.replaceAll(CSP_NONCE_PLACEHOLDER, nonce);
}
