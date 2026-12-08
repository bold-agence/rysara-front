import { Component } from '@angular/core';
import { HOTEL_CONTACT } from '../../core/constants/hotel.constants';
import { ContactCtaComponent } from '../../shared/components/contact-cta/contact-cta.component';
import { FeatureBannerComponent } from '../../shared/components/feature-banner/feature-banner.component';
import { HeroComponent } from '../../shared/components/hero/hero.component';
import { TouchTraceDirective } from '../../shared/directives/touch-trace.directive';
import { RevealDirective } from '../../shared/directives/reveal.directive';
import { PageLink } from '../../shared/models/page-link.model';

/**
 * Notre hôtel : bienvenue, histoire (photo qui reste en place, lettres RY / SA / RA), valeurs (trait
 * au survol, ou au défilement sur téléphone), atouts, localisation et bloc contact.
 */
@Component({
  selector: 'ry-our-hotel',
  imports: [
    RevealDirective,
    TouchTraceDirective,
    HeroComponent,
    FeatureBannerComponent,
    ContactCtaComponent,
  ],
  templateUrl: './our-hotel.component.html',
  styleUrl: './our-hotel.component.css',
})
export class OurHotelComponent {
  protected readonly hero = {
    kicker: $localize`:@@ourHotel.hero.kicker:Une histoire de famille`,
    heading: $localize`:@@ourHotel.hero.title:Notre hôtel`,
    subtitle: $localize`:@@ourHotel.hero.subtitle:Le meilleur de l'hôtellerie, au juste prix.`,
  };

  protected readonly location = {
    kicker: $localize`:@@ourHotel.location.kicker:Une localisation exceptionnelle`,
    headingLines: [
      $localize`:@@ourHotel.location.titleLine1:Au cœur`,
      $localize`:@@ourHotel.location.titleLine2:du Plateau`,
    ],
    text: $localize`:@@ourHotel.location.text:Le quartier d'affaires et historique de Dakar. Rendez-vous professionnels, découverte de la capitale ou détente en bord de mer : tout est à portée de main, dans un environnement calme où il fait bon se reposer après une journée bien remplie.`,
    action: {
      label: $localize`:@@ourHotel.location.map:Voir le plan d'accès`,
      href: HOTEL_CONTACT.mapsUrl,
      external: true,
    } satisfies PageLink,
  };

  protected readonly contact = {
    imageAlt: $localize`:@@ourHotel.contact.imageAlt:Accueil d'un client à la réception`,
    kicker: $localize`:@@ourHotel.contact.kicker:8, avenue des Jambaars · Dakar`,
    heading: $localize`:@@ourHotel.contact.title:Notre équipe est à votre écoute`,
    text: $localize`:@@ourHotel.contact.text:De votre arrivée à votre départ, la réception vous accueille 24 h/24 pour faire de votre séjour une expérience inoubliable.`,
    action: {
      label: $localize`:@@ourHotel.contact.action:Je réserve`,
      route: 'booking',
    } satisfies PageLink,
  };
}
