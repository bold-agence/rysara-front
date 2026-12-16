import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContactCtaComponent } from '../../shared/components/contact-cta/contact-cta.component';
import { HeroComponent } from '../../shared/components/hero/hero.component';
import { Review, ReviewsComponent } from '../../shared/components/reviews/reviews.component';
import { SubnavComponent, SubnavItem } from '../../shared/components/subnav/subnav.component';
import { ParallaxDirective } from '../../shared/directives/parallax.directive';
import { RevealDirective } from '../../shared/directives/reveal.directive';
import { TouchTraceDirective } from '../../shared/directives/touch-trace.directive';
import { PageLink } from '../../shared/models/page-link.model';
import { RoutePathPipe } from '../../shared/pipes/route-path.pipe';
import { CONTACT_FORM_ANCHOR } from '../../core/navigation/anchors';

/** Sujet pré-choisi dans le formulaire de contact pour une demande de devis. */
const QUOTE_QUERY = { sujet: 'evenement' } as const;

/**
 * Séminaires & Événements : manifeste, sous-navigation, séminaires, piliers, forfaits (trait des
 * valeurs au doigt), réceptions (mosaïque et 4 raisons), témoignages et bloc « Parlons de votre projet ».
 * Les demandes de devis mènent directement au formulaire de contact (ancre #formulaire), avec le
 * sujet « événement ».
 */
@Component({
  selector: 'ry-events',
  imports: [
    RouterLink,
    RoutePathPipe,
    RevealDirective,
    ParallaxDirective,
    TouchTraceDirective,
    HeroComponent,
    SubnavComponent,
    ReviewsComponent,
    ContactCtaComponent,
  ],
  templateUrl: './events.component.html',
  styleUrl: './events.component.css',
})
export class EventsComponent {
  protected readonly quoteQuery = QUOTE_QUERY;
  protected readonly formAnchor = CONTACT_FORM_ANCHOR;

  protected readonly hero = {
    kicker: $localize`:@@events.hero.kicker:Le Rysara, partenaire de vos événements`,
    heading: $localize`:@@events.hero.title:Séminaires & Événements`,
    subtitle: $localize`:@@events.hero.subtitle:3 salles équipées, de 20 à 60 personnes.`,
  };

  protected readonly sections: readonly SubnavItem[] = [
    { id: 'seminaires', label: $localize`:@@events.nav.meetings:Séminaires` },
    { id: 'forfaits', label: $localize`:@@events.nav.packages:Forfaits` },
    { id: 'evenements', label: $localize`:@@events.nav.events:Réceptions & événements` },
    { id: 'avis', label: $localize`:@@events.nav.reviews:Témoignages` },
  ];

  protected readonly reviews = {
    label: $localize`:@@events.reviews.label:Ils nous ont fait confiance`,
    items: [
      {
        quote: $localize`:@@events.reviews.celya.quote:« Nous avons choisi le Rysara pour notre séminaire annuel de rentrée. Nous sommes très satisfaits de l'ensemble des services proposés. »`,
        author: $localize`:@@events.reviews.celya.author:Celya T. · Séminaire`,
      },
      {
        quote: $localize`:@@events.reviews.walid.quote:« Formation de notre équipe technique : tout a été absolument parfait dans l'organisation, supervisée par l'équipe très professionnelle de l'hôtel. Un grand merci à eux. »`,
        author: $localize`:@@events.reviews.walid.author:Walid H. · Formation`,
      },
    ] satisfies Review[],
  };

  protected readonly contact = {
    imageAlt: $localize`:@@events.contact.imageAlt:Une hôtesse du Rysara`,
    kicker: $localize`:@@events.contact.kicker:Séminaires, réceptions, événements`,
    heading: $localize`:@@events.contact.title:Parlons de votre projet`,
    text: $localize`:@@events.contact.text:Dites-nous la date, le nombre de participants et le format souhaité : nous vous préparons une proposition sur mesure.`,
    action: {
      label: $localize`:@@events.quote:Demander un devis`,
      route: 'contact',
      queryParams: QUOTE_QUERY,
      fragment: CONTACT_FORM_ANCHOR,
    } satisfies PageLink,
  };
}
