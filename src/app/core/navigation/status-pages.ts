import { RESPONSE_INIT, inject } from '@angular/core';
import { CanMatchFn, RedirectCommand, Router } from '@angular/router';
import { toApiError } from '../http/api-error';

/**
 * Pages d'erreur affichées SOUS l'adresse demandée (sans la changer) : un resolver qui ne peut pas
 * charger ses données renvoie vers l'une d'elles avec `skipLocationChange`. Ces chemins ne
 * s'ouvrent jamais directement (garde `internalNavigationOnly`) : tapés à la main, ils donnent la 404.
 */
export const STATUS_PAGE_PATHS = {
  notFound: '-/404',
  unavailable: '-/503',
} as const;

/** Délai conseillé avant de réessayer quand l'API est indisponible (en-tête Retry-After). */
const RETRY_AFTER_SECONDS = '120';

/** Laisse passer seulement une navigation interne qui ne change pas l'adresse affichée. */
export const internalNavigationOnly: CanMatchFn = () =>
  inject(Router).currentNavigation()?.extras.skipLocationChange === true;

/**
 * Pour un resolver : page 404 si l'API répond « introuvable » (hébergement inconnu ou masqué),
 * page 503 sinon (API sans réponse, en panne, ou toute autre erreur).
 */
export function statusPageRedirect(router: Router, error: unknown): RedirectCommand {
  const page = toApiError(error).isNotFound ? 'notFound' : 'unavailable';
  return new RedirectCommand(router.parseUrl(`/${STATUS_PAGE_PATHS[page]}`), {
    skipLocationChange: true,
  });
}

/**
 * Statut HTTP de la réponse du rendu serveur (rien dans le navigateur). 503 : avec Retry-After.
 * À appeler dans le constructeur de la page d'erreur.
 */
export function setResponseStatus(status: 404 | 503): void {
  const response = inject(RESPONSE_INIT, { optional: true });
  if (!response) {
    return;
  }
  response.status = status;
  if (status === 503 && response.headers instanceof Headers) {
    response.headers.set('Retry-After', RETRY_AFTER_SECONDS);
  }
}
