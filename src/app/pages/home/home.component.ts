import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { AccommodationCatalogService } from '../../core/data/accommodation/accommodation-catalog.service';
import { Accommodation } from '../../core/data/accommodation/accommodation.model';
import { RouterLink } from '@angular/router';
import { AccommodationCarouselComponent } from '../../shared/components/accommodation-carousel/accommodation-carousel.component';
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
 * carrousel des hébergements, prestations, bandeau « Réservez », séminaires et événements, excursions,
 * témoignages.
 * Hébergements : ceux en ligne (API), lus pendant le rendu serveur ; si l'API ne répond pas, la section
 * garde son titre et son lien « Tout voir », sans carrousel.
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
    AccommodationCarouselComponent,
  ],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
})
export class HomeComponent {
  protected readonly siteName = siteName();

  /** Hébergements en ligne ; `null` si l'API n'a pas répondu (section sans carrousel). */
  protected readonly accommodations = toSignal(
    inject(AccommodationCatalogService)
      .online()
      .pipe(catchError(() => of(null))),
    { initialValue: [] as Accommodation[] },
  );

  protected readonly hero = {
    kicker: $localize`:@@home.hero.kicker:Hôtel 4 étoiles à Dakar`,
    subtitle: $localize`:@@home.hero.subtitle:Offrez-vous une expérience unique.`,
    linksLabel: $localize`:@@home.hero.linksLabel:Accès rapide`,
    links: [
      { label: $localize`:@@home.hero.accommodations:Hébergements`, href: '#hebergements' },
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
