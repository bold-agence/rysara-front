import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HotelInfoStore } from '../../../core/data/settings/hotel-info.store';
import { RevealDirective } from '../../directives/reveal.directive';
import { ParallaxDirective } from '../../directives/parallax.directive';
import { PageLink } from '../../models/page-link.model';
import { RoutePathPipe } from '../../pipes/route-path.pipe';

/**
 * Bloc contact en bas de page (`.cta2`) : photo qui glisse doucement, accroche, titre, texte,
 * téléphone et WhatsApp de l'hôtel (API ; absents sans elle), puis un bouton.
 */
@Component({
  selector: 'section[ry-contact-cta]',
  imports: [RouterLink, RoutePathPipe, RevealDirective, ParallaxDirective],
  templateUrl: './contact-cta.component.html',
  styleUrl: './contact-cta.component.css',
  host: { class: 'cta2' },
})
export class ContactCtaComponent {
  readonly image = input.required<string>();
  readonly imageAlt = input.required<string>();
  readonly kicker = input.required<string>();
  readonly heading = input.required<string>();
  readonly text = input.required<string>();
  readonly action = input.required<PageLink>();

  protected readonly hotel = inject(HotelInfoStore).info;
  protected readonly labels = {
    phone: $localize`:@@shared.contactCta.phone:Téléphone`,
    whatsapp: 'WhatsApp',
  };
}
