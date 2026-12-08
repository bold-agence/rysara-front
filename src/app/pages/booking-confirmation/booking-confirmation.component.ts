import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HOTEL_CONTACT } from '../../core/constants/hotel.constants';
import { SimpleHeroComponent } from '../../shared/components/simple-hero/simple-hero.component';
import { RoutePathPipe } from '../../shared/pipes/route-path.pipe';

/**
 * Confirmation d'une demande de réservation : remerciement, délai de réponse, coordonnées, retour à
 * l'accueil ou aux hébergements. Page fixe (pré-rendue), hors des moteurs de recherche.
 */
@Component({
  selector: 'ry-booking-confirmation',
  imports: [RouterLink, RoutePathPipe, SimpleHeroComponent],
  templateUrl: './booking-confirmation.component.html',
  styleUrl: './booking-confirmation.component.css',
})
export class BookingConfirmationComponent {
  protected readonly contact = HOTEL_CONTACT;

  protected readonly hero = {
    kicker: $localize`:@@bookingConfirmation.hero.kicker:Demande enregistrée`,
    heading: $localize`:@@bookingConfirmation.hero.title:Merci pour votre demande`,
  };
}
