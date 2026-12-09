import { Component, computed, inject, output } from '@angular/core';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { BookingStore } from '../booking.store';
import { nightsLabel } from '../booking-texts';

/**
 * Barre du bas sur téléphone et tablette (`.res-mbar`, jusqu'à 900 px, étape Séjour) : hébergement
 * choisi et durée, estimation, bouton « Continuer ». Cachée par rysara.css sur ordinateur.
 */
@Component({
  selector: 'div[ry-booking-mobile-bar]',
  templateUrl: './booking-mobile-bar.component.html',
  styleUrl: './booking-mobile-bar.component.css',
  host: { class: 'res-mbar', 'aria-live': 'polite', '[class.has-room]': '!!store.selected()' },
})
export class BookingMobileBarComponent {
  protected readonly store = inject(BookingStore);
  private readonly lang = inject(CURRENT_LANG);
  /** « Continuer » : l'étape Séjour vérifie ce qui manque. */
  readonly continued = output<void>();
  protected readonly continueText = $localize`:@@booking.continue:Continuer`;

  protected readonly top = computed(() => {
    const accommodation = this.store.selected();
    if (!accommodation) {
      return $localize`:@@booking.summary.none:Aucun hébergement choisi`;
    }
    const nights = this.store.nights();
    const name = accommodation.name[this.lang];
    return nights ? `${name} · ${nightsLabel(nights)}` : name;
  });

  protected readonly main = computed(() =>
    this.store.selected()
      ? (this.store.estimate()?.text ?? '–')
      : $localize`:@@booking.summary.choose:Choisissez un hébergement`,
  );
}
