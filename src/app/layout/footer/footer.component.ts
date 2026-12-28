import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AGENCY_LINK, socialLinks } from '../../core/constants/hotel.constants';
import { HotelInfoStore } from '../../core/data/settings/hotel-info.store';
import { LocalizedRouteService } from '../../core/i18n/localized-route.service';
import { RoutePathPipe } from '../../shared/pipes/route-path.pipe';
import { FooterStackDirective } from './footer-stack.directive';

/**
 * Pied de page : paiement sur place, coordonnées, trois colonnes de liens, mentions et crédit.
 * Sur une page d'erreur (404, 503), le bloc « Paiement sur place » n'est pas affiché. Coordonnées et
 * lien WhatsApp de l'API (GET /api/settings) : sans elle, ils sont absents.
 */
@Component({
  selector: 'footer[ry-footer]',
  imports: [RouterLink, RoutePathPipe, FooterStackDirective],
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.css',
  host: { class: 'footer', id: 'contact' },
})
export class FooterComponent {
  protected readonly hotel = inject(HotelInfoStore).info;
  protected readonly socialLinks = computed(() => socialLinks(this.hotel()));
  /** « 8, Avenue des Jambaars · Plateau, Dakar ». */
  protected readonly address = computed(() => this.hotel()?.addressLines.join(' · ') ?? null);
  protected readonly agency = AGENCY_LINK;
  private readonly localizedRoute = inject(LocalizedRouteService);
  /** Page connue de la table des chemins ; une page d'erreur n'a pas de clé. */
  protected readonly showPayment = computed(() => this.localizedRoute.page().key !== null);
}
