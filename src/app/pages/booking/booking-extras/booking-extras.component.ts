import { Component, computed, inject } from '@angular/core';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { BookingStore } from '../booking.store';
import { daysLabel, extraPrice } from '../booking-texts';

/** Sélecteur « − 2 jours + » d'un service par jour coché (de 1 au nombre de nuits). */
interface DaysStepper {
  readonly value: number;
  readonly label: string;
  readonly atMin: boolean;
  readonly atMax: boolean;
}

/**
 * Services & options de l'étape Séjour (`.res-svc`), affichés une fois l'hébergement choisi : une carte
 * par service en ligne, avec son prix du catalogue (toute la carte coche le service). Un service
 * facturé par jour (PER_DAY, quel que soit son code), coché avec des dates, reçoit sous son prix un
 * sélecteur « − 2 jours + » (prérempli avec le nombre de nuits). Le montant des services cochés vient
 * du devis de l'API (récapitulatif).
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

  protected readonly lessText = $localize`:@@booking.extras.lessDays:Un jour de moins`;
  protected readonly moreText = $localize`:@@booking.extras.moreDays:Un jour de plus`;

  protected readonly items = computed(() => {
    const checked = this.store.extras();
    const chosen = this.store.chosenExtras();
    const nights = this.store.nights();
    return this.store.extrasCatalog().map((extra) => {
      const days = chosen.find((item) => item.extra.code === extra.code)?.days ?? null;
      return {
        code: extra.code,
        name: extra.name[this.lang],
        description: extra.description[this.lang],
        price: extraPrice(extra, this.lang),
        checked: checked.includes(extra.code),
        days:
          days === null
            ? null
            : ({
                value: days,
                label: daysLabel(days),
                atMin: days <= 1,
                atMax: days >= nights,
              } satisfies DaysStepper),
      };
    });
  });

  protected toggle(code: string, event: Event): void {
    this.store.toggleExtra(code, (event.target as HTMLInputElement).checked);
  }

  /**
   * « − » ou « + » : le store refuse ce qui sort de 1 à n nuits (bouton grisé, `aria-disabled` : il
   * garde le focus aux limites, contrairement à `disabled`).
   */
  protected step(code: string, value: number, delta: -1 | 1): void {
    this.store.setExtraDays(code, value + delta);
  }
}
