import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { HOTEL_CONTACT, HOTEL_LOCATION } from '../../core/constants/hotel.constants';
import { CURRENT_LANG } from '../../core/i18n/current-lang';
import { ContactCtaComponent } from '../../shared/components/contact-cta/contact-cta.component';
import { FeatureBannerComponent } from '../../shared/components/feature-banner/feature-banner.component';
import { HeroComponent } from '../../shared/components/hero/hero.component';
import { RevealDirective } from '../../shared/directives/reveal.directive';
import { PageLink } from '../../shared/models/page-link.model';
import { ContactFaqComponent } from './contact-faq/contact-faq.component';
import { CONTACT_FORM_ANCHOR } from '../../core/navigation/anchors';
import { ContactFormComponent } from './contact-form/contact-form.component';
import { ContactPrices } from './contact-prices';
import { accessText, faqItems } from './contact-texts';

/**
 * Contact : coordonnées et horaires, formulaire « Écrivez-nous », bandeau « Accès », questions
 * fréquentes et bloc « Préparez votre séjour ». Les montants (navette, chauffeur) viennent de l'API
 * à chaque rendu (resolver) ; sans eux, les phrases s'affichent sans montant.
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
    inject(ActivatedRoute).data.pipe(map((data) => data['prices'] as ContactPrices)),
    { requireSync: true },
  );

  protected readonly contact = HOTEL_CONTACT;
  /** « 8, Avenue des Jambaars » puis « Plateau, Dakar » (deux lignes, comme le template). */
  protected readonly addressLines = HOTEL_CONTACT.address.split(' · ');

  protected readonly hero = {
    kicker: $localize`:@@contact.hero.kicker:Votre séjour commence ici`,
    heading: $localize`:@@contact.hero.title:Contactez-nous`,
    subtitle: $localize`:@@contact.hero.subtitle:Réception ouverte 24 h/24.`,
  };

  protected readonly access = computed(() => ({
    kicker: `${HOTEL_LOCATION.streetAddress} · ${HOTEL_LOCATION.addressRegion}`,
    headingLines: [
      $localize`:@@contact.access.titleLine1:Votre escale`,
      $localize`:@@contact.access.titleLine2:au Rysara`,
    ],
    text: accessText(this.prices(), this.lang),
    action: {
      label: $localize`:@@contact.access.map:Itinéraire Google Maps`,
      href: HOTEL_CONTACT.mapsUrl,
      external: true,
    } satisfies PageLink,
  }));

  protected readonly faq = computed(() => faqItems(this.prices(), this.lang));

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
