import { RenderMode, ServerRoute } from '@angular/ssr';
import { BUILD_LANG } from './core/i18n/current-lang';
import { ROUTE_PATHS } from './core/i18n/route-paths';

/**
 * Mode de rendu par route (proposition validée) :
 *
 * | Route (FR et EN)                                               | Mode         |
 * | -------------------------------------------------------------- | ------------ |
 * | Accueil, Nos hébergements, fiches, Réservation                 | Server       |
 * | Notre hôtel, Restaurant, Séminaires, Contact, pages légales,   | Prerender    |
 * | Confirmation                                                   |              |
 * | Toute autre adresse                                            | Server + 404 |
 *
 * - Server : prix, hébergements en ligne et disponibilités viennent de l'API (cache serveur de 60 s).
 * - Prerender : contenu fixe ; le site reste lisible même si l'API tombe.
 * - Une page qui ne peut pas charger ses données affiche la 404 ou la 503 sous la même adresse, avec
 *   le bon statut (src/app/core/navigation/status-pages.ts).
 * Chaque page est ajoutée ici avec sa PR. Pour l'instant : l'accueil et la fiche provisoires.
 */
export const serverRoutes: ServerRoute[] = [
  { path: ROUTE_PATHS.home[BUILD_LANG], renderMode: RenderMode.Server },
  { path: ROUTE_PATHS.accommodationDetail[BUILD_LANG], renderMode: RenderMode.Server },
  { path: '**', renderMode: RenderMode.Server, status: 404 },
];
