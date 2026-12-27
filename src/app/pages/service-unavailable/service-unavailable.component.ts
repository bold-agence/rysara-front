import { DOCUMENT } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HotelInfoStore } from '../../core/data/settings/hotel-info.store';
import { setResponseStatus } from '../../core/navigation/status-pages';
import { SimpleHeroComponent } from '../../shared/components/simple-hero/simple-hero.component';
import { RoutePathPipe } from '../../shared/pipes/route-path.pipe';

/**
 * Page « Service momentanément indisponible », affichée sous l'adresse demandée quand une page ne
 * peut pas charger ses données (API sans réponse ou en panne, sans réponse en cache). Statut 503
 * avec Retry-After : les moteurs de recherche repasseront plus tard sans retirer la page.
 */
@Component({
  selector: 'ry-service-unavailable',
  imports: [RouterLink, RoutePathPipe, SimpleHeroComponent],
  templateUrl: './service-unavailable.component.html',
  styleUrl: './service-unavailable.component.css',
})
export class ServiceUnavailableComponent {
  protected readonly hero = {
    kicker: $localize`:@@unavailable.label:Erreur 503`,
    heading: $localize`:@@unavailable.title:Service momentanément indisponible`,
  };

  private readonly document = inject(DOCUMENT);
  /** Téléphone de l'API, souvent absent ici (API en panne) : la phrase s'en passe alors. */
  protected readonly hotel = inject(HotelInfoStore).info;

  constructor() {
    setResponseStatus(503);
  }

  /** Recharge la page demandée (l'adresse affichée n'a pas changé). */
  protected retry(): void {
    this.document.defaultView?.location.reload();
  }
}
