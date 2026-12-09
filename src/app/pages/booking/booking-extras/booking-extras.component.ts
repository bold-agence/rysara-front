import { Component, computed, inject } from '@angular/core';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { BookingStore } from '../booking.store';
import { extraPrice } from '../booking-texts';

/**
 * Services & options de l'étape Séjour (`.res-svc`), affichés une fois l'hébergement choisi : une case
 * par service en ligne, avec son prix du catalogue. Le montant des services cochés vient du devis de
 * l'API (récapitulatif).
 */
@Component({
  selector: 'div[ry-booking-extras]',
  templateUrl: './booking-extras.component.html',
  styleUrl: './booking-extras.component.css',
  host: { class: 'res-svc' },
})
export class BookingExtrasComponent {
  protected readonly store = inject(BookingStore);
  private readonly lang = inject(CURRENT_LANG);

  protected readonly items = computed(() => {
    const checked = this.store.extras();
    return this.store.extrasCatalog().map((extra) => ({
      code: extra.code,
      name: extra.name[this.lang],
      description: extra.description[this.lang],
      price: extraPrice(extra, this.lang),
      checked: checked.includes(extra.code),
    }));
  });

  protected toggle(code: string, event: Event): void {
    this.store.toggleExtra(code, (event.target as HTMLInputElement).checked);
  }
}
