import { Component, computed, inject, input, output } from '@angular/core';
import { HotelInfoStore } from '../../../core/data/settings/hotel-info.store';
import { AccommodationCategory } from '../../../core/data/accommodation/accommodation.model';
import { EmptyReason } from '../booking-list';
import {
  EmptyTexts,
  emptyCapacityTexts,
  emptyCategoryTexts,
  emptyFullTexts,
} from '../booking-texts';

/** Pourquoi la liste ne s'affiche pas : liste vide, ou disponibilités qui n'ont pas pu être lues. */
export type BookingEmptyReason = EmptyReason | 'availability';

/**
 * Encadré à la place de la liste (`.res-empty`), avec la correction la plus utile :
 * - autre onglet : « Voir tous les hébergements » ;
 * - trop de personnes : « Revenir à 2 adultes » ;
 * - complet : seulement l'appel à l'hôtel ;
 * - disponibilités non vérifiées (API) : « Réessayer ».
 */
@Component({
  selector: 'div[ry-booking-empty]',
  templateUrl: './booking-empty.component.html',
  styleUrl: './booking-empty.component.css',
  host: { class: 'res-empty' },
})
export class BookingEmptyComponent {
  readonly reason = input.required<BookingEmptyReason>();
  readonly category = input<AccommodationCategory | null>(null);
  /** Hébergements qui conviennent dans les autres onglets. */
  readonly others = input(0);
  readonly adults = input(2);
  readonly children = input(0);
  /** Clic sur la correction proposée. */
  readonly fix = output<BookingEmptyReason>();

  /** « Appeler l'hôtel · +221… » : seulement si l'API donne le téléphone. */
  protected readonly call = computed(() => {
    const phone = this.hotel()?.phone;
    return phone
      ? {
          href: phone.href,
          text: $localize`:@@booking.empty.call:Appeler l'hôtel · ${phone.display}:phone:`,
        }
      : null;
  });
  private readonly hotel = inject(HotelInfoStore).info;

  protected readonly texts = computed<EmptyTexts>(() => {
    switch (this.reason()) {
      case 'category':
        return emptyCategoryTexts(this.category(), this.others());
      case 'capacity':
        return emptyCapacityTexts(this.adults(), this.children());
      case 'full':
        return emptyFullTexts();
      case 'availability':
        return {
          title: $localize`:@@booking.empty.availability.title:Disponibilités non vérifiées`,
          text: $localize`:@@booking.empty.availability.text:Les disponibilités n'ont pas pu être vérifiées pour ces dates. Réessayez dans un instant, ou appelez l'hôtel.`,
        };
    }
  });

  protected readonly fixLabel = computed<string | null>(() => {
    switch (this.reason()) {
      case 'category':
        return $localize`:@@booking.empty.seeAll:Voir tous les hébergements`;
      case 'capacity':
        return $localize`:@@booking.empty.backToTwo:Revenir à 2 adultes`;
      case 'availability':
        return $localize`:@@booking.empty.retry:Réessayer`;
      case 'full':
        return null;
    }
  });
}
