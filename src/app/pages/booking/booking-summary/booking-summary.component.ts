import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { RoutePathPipe } from '../../../shared/pipes/route-path.pipe';
import { BookingStore } from '../booking.store';
import {
  categoryName,
  extraLineText,
  extraName,
  formatDate,
  lineDays,
  nightsLabel,
  partyLabel,
} from '../booking-texts';

/**
 * Récapitulatif (`aside.res-sum`) : photo et nom de l'hébergement choisi (liens vers sa fiche), dates,
 * durée, invités, services cochés et estimation. Les montants sont ceux de l'API (devis, ou liste
 * des disponibilités en l'attendant) ; aucun prix n'est calculé ici.
 */
@Component({
  selector: 'aside[ry-booking-summary]',
  imports: [RouterLink, RoutePathPipe],
  templateUrl: './booking-summary.component.html',
  styleUrl: './booking-summary.component.css',
  host: { class: 'res-sum' },
})
export class BookingSummaryComponent {
  protected readonly store = inject(BookingStore);
  private readonly lang = inject(CURRENT_LANG);

  /** L'hébergement choisi, dans une liste d'un élément : la photo est recréée (fondu) à chaque choix. */
  protected readonly chosen = computed(() => {
    const accommodation = this.store.selected();
    if (!accommodation) {
      return [];
    }
    const name = accommodation.name[this.lang];
    return [
      {
        slug: accommodation.slug,
        name,
        category: categoryName(accommodation.category),
        image: accommodation.cover?.path ?? null,
      },
    ];
  });

  protected readonly rows = computed(() => {
    const search = this.store.search();
    const nights = this.store.nights();
    return {
      checkIn: formatDate(search.checkIn, this.lang, 'long'),
      checkOut: formatDate(search.checkOut, this.lang, 'long'),
      nights: nights ? nightsLabel(nights) : '–',
      guests: partyLabel(search.adults, search.children, search.rooms),
    };
  });

  /**
   * Services cochés (« Voiture avec chauffeur · 2 jours ») : montant de la ligne du devis, ou prix du
   * catalogue en l'attendant. Les jours sont ceux du champ (à l'étape Merci : ceux de la demande).
   */
  protected readonly extras = computed(() => {
    const lines = this.store.estimate()?.quote?.extras ?? [];
    const finished = this.store.finished();
    return this.store.chosenExtras().map(({ extra, days }) => {
      const line = lines.find((item) => item.code === extra.code);
      return {
        code: extra.code,
        name: extraName(extra.name[this.lang], finished && line ? lineDays(line) : days),
        amount: extraLineText(extra, line, this.lang),
      };
    });
  });

  protected readonly total = computed(() => this.store.estimate()?.text ?? '–');
  protected readonly pending = computed(() => !!this.store.estimate()?.pending);
}
