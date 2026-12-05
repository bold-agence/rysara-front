import { RenderMode, ServerRoute } from '@angular/ssr';

/**
 * Mode de rendu par route : l'accueil provisoire est pré-rendu ; toute autre adresse est rendue par
 * le serveur avec le statut 404 (vraie 404, en français comme en anglais).
 */
export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Prerender },
  { path: '**', renderMode: RenderMode.Server, status: 404 },
];
