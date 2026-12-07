import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { setResponseStatus } from '../../core/navigation/status-pages';
import { RoutePathPipe } from '../../shared/pipes/route-path.pipe';

/**
 * Page 404 PROVISOIRE, en français et en anglais, dans le style de la 404 du template.
 * Statut 404 : posé par le serveur pour une adresse inconnue (app.routes.server.ts), et par cette
 * page quand un resolver l'affiche sous une adresse connue (hébergement inconnu ou masqué).
 * Elle sera reprise plus tard.
 */
@Component({
  selector: 'ry-not-found',
  imports: [RouterLink, RoutePathPipe],
  templateUrl: './not-found.component.html',
  styleUrl: './not-found.component.css',
})
export class NotFoundComponent {
  constructor() {
    setResponseStatus(404);
  }
}
