import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RoutePathPipe } from '../../shared/pipes/route-path.pipe';

/**
 * Page 404 PROVISOIRE, en français et en anglais, dans le style de la 404 du template.
 * Le serveur la renvoie avec le statut 404 (app.routes.server.ts). Elle sera reprise plus tard.
 */
@Component({
  selector: 'ry-not-found',
  imports: [RouterLink, RoutePathPipe],
  templateUrl: './not-found.component.html',
  styleUrl: './not-found.component.css',
})
export class NotFoundComponent {}
