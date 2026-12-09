import { RenderMode, ServerRoute } from '@angular/ssr';
import { BUILD_LANG } from './core/i18n/current-lang';
import { ROUTE_PATHS, RouteKey } from './core/i18n/route-paths';

/**
 * Mode de rendu par route (proposition validée) :
 *
 * | Route (FR et EN)                                               | Mode         |
 * | -------------------------------------------------------------- | ------------ |
 * | Accueil, Nos hébergements, fiches, Réservation, Contact        | Server       |
 * | Notre hôtel, Restaurant, Séminaires, pages légales             | Prerender    |
 * | Toute autre adresse                                            | Server + 404 |
 *
 * - Server : prix, hébergements en ligne et disponibilités viennent de l'API (cache serveur de 60 s).
 *   Contact : les montants de la FAQ (navette, chauffeur) restent à jour ; sans API, la page
 *   s'affiche sans montant.
 * - Prerender : contenu fixe ; le site reste lisible même si l'API tombe.
 * - Une page qui ne peut pas charger ses données affiche la 404 ou la 503 sous la même adresse, avec
 *   le bon statut (src/app/core/navigation/status-pages.ts).
 * - Les adresses absolues des pages pré-rendues (canonique, hreflang, données structurées) portent un
 *   marqueur que le serveur remplace par SITE_URL (src/server/site-url.ts).
 * Chaque page est ajoutée ici avec sa PR.
 */
const prerendered: readonly RouteKey[] = [
  'ourHotel',
  'restaurant',
  'events',
  'legalNotice',
  'terms',
  'privacyPolicy',
];

export const serverRoutes: ServerRoute[] = [
  { path: ROUTE_PATHS.home[BUILD_LANG], renderMode: RenderMode.Server },
  ...prerendered.map((key): ServerRoute => ({
    path: ROUTE_PATHS[key][BUILD_LANG],
    renderMode: RenderMode.Prerender,
  })),
  { path: ROUTE_PATHS.accommodations[BUILD_LANG], renderMode: RenderMode.Server },
  { path: ROUTE_PATHS.accommodationDetail[BUILD_LANG], renderMode: RenderMode.Server },
  { path: ROUTE_PATHS.booking[BUILD_LANG], renderMode: RenderMode.Server },
  { path: ROUTE_PATHS.contact[BUILD_LANG], renderMode: RenderMode.Server },
  { path: '**', renderMode: RenderMode.Server, status: 404 },
];
