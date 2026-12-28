import { RenderMode, ServerRoute } from '@angular/ssr';
import { BUILD_LANG } from './core/i18n/current-lang';
import { ROUTE_PATHS, RouteKey } from './core/i18n/route-paths';

/**
 * Mode de rendu par route :
 *
 * | Route (FR et EN)                                               | Mode         |
 * | -------------------------------------------------------------- | ------------ |
 * | Toutes les pages du site                                       | Server       |
 * | Toute autre adresse                                            | Server + 404 |
 *
 * - Server : prix, hébergements, disponibilités, coordonnées et horaires de l'hôtel viennent de l'API
 *   (cache serveur de 60 s) ; ils restent à jour sans reconstruire. Plus de pré-rendu (décision du
 *   2026-12-27) : le pied de page de chaque page et les CGV citent les coordonnées et les prix de
 *   l'API. Sans API, les pages qui n'en dépendent pas s'affichent quand même, sans coordonnées ni
 *   montants.
 * - Une page qui ne peut pas charger ses données affiche la 404 ou la 503 sous la même adresse, avec
 *   le bon statut (src/app/core/navigation/status-pages.ts).
 * - Les adresses absolues (canonique, hreflang, données structurées) portent un marqueur que le
 *   serveur remplace par SITE_URL (src/server/site-url.ts).
 */
const pages: readonly RouteKey[] = [
  'home',
  'ourHotel',
  'accommodations',
  'accommodationDetail',
  'booking',
  'restaurant',
  'events',
  'contact',
  'legalNotice',
  'terms',
  'privacyPolicy',
];

export const serverRoutes: ServerRoute[] = [
  ...pages.map((key): ServerRoute => ({
    path: ROUTE_PATHS[key][BUILD_LANG],
    renderMode: RenderMode.Server,
  })),
  { path: '**', renderMode: RenderMode.Server, status: 404 },
];
