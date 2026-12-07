import { DOCUMENT } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HOTEL_CONTACT } from '../../core/constants/hotel.constants';
import { setResponseStatus } from '../../core/navigation/status-pages';
import { RoutePathPipe } from '../../shared/pipes/route-path.pipe';

/**
 * Page « Service momentanément indisponible », affichée sous l'adresse demandée quand une page ne
 * peut pas charger ses données (API sans réponse ou en panne, sans réponse en cache). Statut 503
 * avec Retry-After : les moteurs de recherche repasseront plus tard sans retirer la page.
 */
@Component({
  selector: 'ry-service-unavailable',
  imports: [RouterLink, RoutePathPipe],
  templateUrl: './service-unavailable.component.html',
  styleUrl: './service-unavailable.component.css',
})
export class ServiceUnavailableComponent {
  private readonly document = inject(DOCUMENT);
  protected readonly contact = HOTEL_CONTACT;

  constructor() {
    setResponseStatus(503);
  }

  /** Recharge la page demandée (l'adresse affichée n'a pas changé). */
  protected retry(): void {
    this.document.defaultView?.location.reload();
  }
}
