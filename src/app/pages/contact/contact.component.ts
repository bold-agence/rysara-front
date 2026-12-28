import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { HOTEL_MAPS_URL } from '../../core/constants/hotel.constants';
import { HotelInfo, hourText } from '../../core/data/settings/hotel-info';
import { HotelInfoStore } from '../../core/data/settings/hotel-info.store';
import { CURRENT_LANG } from '../../core/i18n/current-lang';
import { ContactCtaComponent } from '../../shared/components/contact-cta/contact-cta.component';
import { FeatureBannerComponent } from '../../shared/components/feature-banner/feature-banner.component';
import { HeroComponent } from '../../shared/components/hero/hero.component';
import { RevealDirective } from '../../shared/directives/reveal.directive';
import { PageLink } from '../../shared/models/page-link.model';
import { ContactFaqComponent } from './contact-faq/contact-faq.component';
import { CONTACT_FORM_ANCHOR } from '../../core/navigation/anchors';
import { ContactFormComponent } from './contact-form/contact-form.component';
import { ExtraPrices } from '../../core/data/extra/extra-prices';
import { accessText, faqItems } from './contact-texts';

/** Accroche du bandeau « Accès » : rue et quartier de l'API, ou le nom de l'hôtel sans elle. */
function accessKicker(hotel: HotelInfo | null): string {
  return hotel
    ? [hotel.street, hotel.district].filter(Boolean).join(' · ')
    : $localize`:@@contact.cta.kicker:Rysara Hôtel · Dakar`;
}

/**
 * Contact : coordonnées et horaires, formulaire « Écrivez-nous », bandeau « Accès », questions
 * fréquentes et bloc « Préparez votre séjour ». Les montants (navette, chauffeur) viennent de l'API
 * à chaque rendu (resolver) ; sans eux, les phrases s'affichent sans montant. Coordonnées et
 * horaires d'arrivée et de départ : GET /api/settings (HotelInfoStore) ; sans eux, ils sont absents.
 */
@Component({
  selector: 'ry-contact',
  imports: [
    RevealDirective,
    HeroComponent,
    FeatureBannerComponent,
    ContactCtaComponent,
    ContactFormComponent,
    ContactFaqComponent,
  ],
  templateUrl: './contact.component.html',
  styleUrl: './contact.component.css',
})
export class ContactComponent {
  private readonly lang = inject(CURRENT_LANG);
  /** Ancre du formulaire (liens « Demander un devis »). */
  protected readonly formAnchor = CONTACT_FORM_ANCHOR;
  private readonly prices = toSignal(
    inject(ActivatedRoute).data.pipe(map((data) => data['prices'] as ExtraPrices)),
    { requireSync: true },
  );

  /** Coordonnées de l'API ; l'adresse en deux lignes, comme le template. */
  protected readonly hotel = inject(HotelInfoStore).info;
  /** « 15 h », « 12 h » (« 3 pm », « 12 pm ») ; null sans réponse de l'API. */
  protected readonly hours = computed(() => {
    const hotel = this.hotel();
    return hotel
      ? {
          checkIn: hourText(hotel.checkInTime, this.lang),
          checkOut: hourText(hotel.checkOutTime, this.lang),
        }
      : null;
  });

  protected readonly hero = {
    kicker: $localize`:@@contact.hero.kicker:Votre séjour commence ici`,
    heading: $localize`:@@contact.hero.title:Contactez-nous`,
    subtitle: $localize`:@@contact.hero.subtitle:Réception ouverte 24 h/24.`,
  };

  protected readonly access = computed(() => ({
    // « 8, Avenue des Jambaars · Plateau » (rue et quartier, comme le template).
    kicker: accessKicker(this.hotel()),
    headingLines: [
      $localize`:@@contact.access.titleLine1:Votre escale`,
      $localize`:@@contact.access.titleLine2:au Rysara`,
    ],
    text: accessText(this.prices(), this.lang),
    action: {
      label: $localize`:@@contact.access.map:Itinéraire Google Maps`,
      href: HOTEL_MAPS_URL,
      external: true,
    } satisfies PageLink,
  }));

  protected readonly faq = computed(() => faqItems(this.prices(), this.hotel(), this.lang));

  protected readonly cta = {
    imageAlt: $localize`:@@contact.cta.imageAlt:Le salon du Bar Lounge`,
    kicker: $localize`:@@contact.cta.kicker:Rysara Hôtel · Dakar`,
    heading: $localize`:@@contact.cta.title:Préparez votre séjour`,
    text: $localize`:@@contact.cta.text:Choisissez vos dates et votre hébergement en quelques étapes. Notre équipe vous confirme la disponibilité par e-mail ou par téléphone.`,
    action: {
      label: $localize`:@@contact.cta.action:Réserver`,
      route: 'booking',
    } satisfies PageLink,
  };
}
