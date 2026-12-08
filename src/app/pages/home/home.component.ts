import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FeatureBannerComponent } from '../../shared/components/feature-banner/feature-banner.component';
import { HeroComponent } from '../../shared/components/hero/hero.component';
import {
  Review,
  ReviewScore,
  ReviewsComponent,
} from '../../shared/components/reviews/reviews.component';
import { DragScrollDirective } from '../../shared/directives/drag-scroll.directive';
import { OpenOnViewDirective } from '../../shared/directives/open-on-view.directive';
import { RevealDirective } from '../../shared/directives/reveal.directive';
import { PageLink } from '../../shared/models/page-link.model';
import { RoutePathPipe } from '../../shared/pipes/route-path.pipe';
import { siteName } from '../../core/seo/site-texts';
import { ExcursionsComponent } from './excursions/excursions.component';
import { QuickBookingBarComponent } from './quick-booking-bar/quick-booking-bar.component';

/**
 * Accueil : bannière avec le logo, réservation rapide, présentation, galerie à faire glisser,
 * prestations, bandeau « Réservez », séminaires et événements, excursions, témoignages.
 * Le carrousel des hébergements arrive avec la page Nos hébergements.
 */
@Component({
  selector: 'ry-home',
  imports: [
    RouterLink,
    RoutePathPipe,
    RevealDirective,
    DragScrollDirective,
    OpenOnViewDirective,
    HeroComponent,
    QuickBookingBarComponent,
    FeatureBannerComponent,
    ExcursionsComponent,
    ReviewsComponent,
  ],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
})
export class HomeComponent {
  protected readonly siteName = siteName();

  protected readonly hero = {
    kicker: $localize`:@@home.hero.kicker:Hôtel 4 étoiles à Dakar`,
    subtitle: $localize`:@@home.hero.subtitle:Offrez-vous une expérience unique.`,
    linksLabel: $localize`:@@home.hero.linksLabel:Accès rapide`,
    // « Hébergements » : la page Nos hébergements, en attendant le carrousel de l'accueil (#hebergements).
    links: [
      { label: $localize`:@@home.hero.accommodations:Hébergements`, route: 'accommodations' },
      { label: $localize`:@@home.hero.restaurant:Restaurant & Bar`, route: 'restaurant' },
      { label: $localize`:@@home.hero.events:Séminaires`, route: 'events' },
      { label: $localize`:@@home.hero.excursions:Excursions`, href: '#excursions' },
    ] satisfies PageLink[],
  };

  protected readonly feature = {
    kicker: $localize`:@@home.feature.kicker:Réservation directe`,
    headingLines: [
      $localize`:@@home.feature.titleLine1:Réservez la chambre`,
      $localize`:@@home.feature.titleLine2:de vos rêves`,
    ],
    action: {
      label: $localize`:@@home.feature.action:Je réserve`,
      route: 'booking',
    } satisfies PageLink,
  };

  protected readonly reviews = {
    label: $localize`:@@home.reviews.label:Témoignages`,
    items: [
      {
        quote: $localize`:@@home.reviews.eva.quote:« Bel hôtel, accueil vraiment agréable, de la réception aux dames de chambre, proche du centre mais dans un endroit calme. Belles prestations, propre, et bon restaurant. »`,
        author: $localize`:@@home.reviews.eva.author:Eva S. · Avis Google`,
      },
      {
        quote: $localize`:@@home.reviews.paul.quote:« Ce qui frappe tout d'abord, c'est l'accueil. Remarquable et chaleureux et constant pendant le séjour. Déco design, chambre moderne, fonctionnelle, très propre. Sourires permanents ! »`,
        author: $localize`:@@home.reviews.paul.author:Paul V. · Avis Tripadvisor`,
      },
      {
        quote: $localize`:@@home.reviews.stephan.quote:« Des chambres confortables, un service impeccable, et une grande proximité avec les plus grandes zones d'affaires et de loisirs. »`,
        author: $localize`:@@home.reviews.stephan.author:Stephan N. · Avis Google`,
      },
    ] satisfies Review[],
    scores: [
      { value: $localize`:@@home.reviews.scoreBooking:4,5/5`, source: 'Booking' },
      { value: $localize`:@@home.reviews.scoreTripadvisor:4,5/5`, source: 'Tripadvisor' },
      { value: $localize`:@@home.reviews.scoreGoogle:4,1/5`, source: 'Google' },
    ] satisfies ReviewScore[],
  };
}
