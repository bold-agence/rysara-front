import { Component, computed, inject } from '@angular/core';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { BookingStore } from '../booking.store';
import { extraPrice } from '../booking-texts';

/** Champ « Jours » d'un service par jour coché : valeur et choix (de 1 au nombre de nuits). */
interface DaysField {
  readonly value: number;
  readonly choices: readonly number[];
}

/**
 * Services & options de l'étape Séjour (`.res-svc`), affichés une fois l'hébergement choisi : une case
 * par service en ligne, avec son prix du catalogue. Un service facturé par jour (PER_DAY, quel que
 * soit son code), coché avec des dates, reçoit un champ « Jours » (prérempli avec le nombre de
 * nuits). Le montant des services cochés vient du devis de l'API (récapitulatif).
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

  /** 1 à n nuits, recalculé seulement quand les nuits changent. */
  private readonly dayChoices = computed(() =>
    Array.from({ length: this.store.nights() }, (_, index) => index + 1),
  );

  protected readonly items = computed(() => {
    const checked = this.store.extras();
    const chosen = this.store.chosenExtras();
    return this.store.extrasCatalog().map((extra) => {
      const days = chosen.find((item) => item.extra.code === extra.code)?.days ?? null;
      return {
        code: extra.code,
        name: extra.name[this.lang],
        description: extra.description[this.lang],
        price: extraPrice(extra, this.lang),
        checked: checked.includes(extra.code),
        days: days === null ? null : ({ value: days, choices: this.dayChoices() } as DaysField),
      };
    });
  });

  protected toggle(code: string, event: Event): void {
    this.store.toggleExtra(code, (event.target as HTMLInputElement).checked);
  }

  protected setDays(code: string, event: Event): void {
    this.store.setExtraDays(code, Number((event.target as HTMLSelectElement).value));
  }
}
