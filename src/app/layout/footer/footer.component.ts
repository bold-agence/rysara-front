import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  AGENCY_LINK,
  HOTEL_CONTACT,
  HOTEL_SOCIAL_LINKS,
} from '../../core/constants/hotel.constants';
import { RoutePathPipe } from '../../shared/pipes/route-path.pipe';
import { FooterStackDirective } from './footer-stack.directive';

/** Pied de page : paiement sur place, coordonnées, trois colonnes de liens, mentions et crédit. */
@Component({
  selector: 'footer[ry-footer]',
  imports: [RouterLink, RoutePathPipe, FooterStackDirective],
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.css',
  host: { class: 'footer', id: 'contact' },
})
export class FooterComponent {
  protected readonly contact = HOTEL_CONTACT;
  protected readonly socialLinks = HOTEL_SOCIAL_LINKS;
  protected readonly agency = AGENCY_LINK;
}
