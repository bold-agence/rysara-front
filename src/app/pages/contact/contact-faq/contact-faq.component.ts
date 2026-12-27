import { Component, computed, inject, input } from '@angular/core';
import { HotelInfoStore } from '../../../core/data/settings/hotel-info.store';
import { RevealDirective } from '../../../shared/directives/reveal.directive';
import { FaqItem, faqIntro } from '../contact-texts';

/**
 * Questions fréquentes de la page Contact (`section.faq#faq`, lien « FAQ » du pied de page).
 * `<details>` natifs, groupés par le même `name` : une seule question ouverte à la fois, comme le
 * template, sans script (un navigateur trop ancien laisse plusieurs questions ouvertes).
 */
@Component({
  selector: 'section[ry-contact-faq]',
  imports: [RevealDirective],
  templateUrl: './contact-faq.component.html',
  styleUrl: './contact-faq.component.css',
  host: { class: 'section faq', id: 'faq' },
})
export class ContactFaqComponent {
  readonly items = input.required<readonly FaqItem[]>();

  private readonly hotel = inject(HotelInfoStore).info;
  protected readonly intro = computed(() => faqIntro(this.hotel()));
}
