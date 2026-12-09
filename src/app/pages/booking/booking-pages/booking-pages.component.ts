import { Component, computed, input, output } from '@angular/core';

/**
 * Pagination de la liste (`nav.res-pages`) : précédente, numéros, suivante. Affichée par l'étape
 * Séjour seulement s'il y a plus d'une page.
 */
@Component({
  selector: 'nav[ry-booking-pages]',
  templateUrl: './booking-pages.component.html',
  styleUrl: './booking-pages.component.css',
  host: { class: 'res-pages' },
})
export class BookingPagesComponent {
  readonly page = input.required<number>();
  readonly pageCount = input.required<number>();
  readonly pageChange = output<number>();

  protected readonly pages = computed(() =>
    Array.from({ length: this.pageCount() }, (_, index) => index + 1),
  );
  protected readonly texts = {
    previous: $localize`:@@booking.pages.previous:Page précédente`,
    next: $localize`:@@booking.pages.next:Page suivante`,
  };

  protected pageLabel(page: number): string {
    return $localize`:@@booking.pages.page:Page ${page}:page:`;
  }

  protected go(page: number): void {
    if (page >= 1 && page <= this.pageCount() && page !== this.page()) {
      this.pageChange.emit(page);
    }
  }
}
