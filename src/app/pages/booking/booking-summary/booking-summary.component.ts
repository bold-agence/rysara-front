import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { RoutePathPipe } from '../../../shared/pipes/route-path.pipe';
import { BookingStore } from '../booking.store';
import { categoryName, extraLineText, formatDate, nightsLabel, partyLabel } from '../booking-texts';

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

  /** Services cochés : montant de la ligne du devis, ou prix du catalogue en l'attendant. */
  protected readonly extras = computed(() => {
    const lines = this.store.estimate()?.quote?.extras ?? [];
    return this.store.selectedExtras().map((extra) => ({
      code: extra.code,
      name: extra.name[this.lang],
      amount: extraLineText(
        extra,
        lines.find((line) => line.code === extra.code),
        this.lang,
      ),
    }));
  });

  protected readonly total = computed(() => this.store.estimate()?.text ?? '–');
  protected readonly pending = computed(() => !!this.store.estimate()?.pending);
}
