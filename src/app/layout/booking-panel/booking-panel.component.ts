import { Component, ElementRef, PLATFORM_ID, effect, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HOTEL_CONTACT } from '../../core/constants/hotel.constants';
import { OverlayService } from '../../core/navigation/overlay.service';

/** Famille d'hébergements du panneau (les hébergements eux-mêmes viendront de l'API). */
type BookingCategory = 'rooms' | 'apartments';

interface CategoryTab {
  readonly key: BookingCategory;
  readonly label: string;
  readonly unit: string;
  readonly image: string;
}

/**
 * Panneau « Réserver » (coquille) : catégories, liste des hébergements, formulaire.
 * Dans cette version, il n'a pas encore de données : la liste des hébergements, le calendrier et
 * l'envoi vers la page Réservation arrivent avec la couche API.
 * Deux racines, comme le template : le fond (`.booking-backdrop`) et le panneau (`aside.booking`).
 */
@Component({
  selector: 'ry-booking-panel',
  templateUrl: './booking-panel.component.html',
  styleUrl: './booking-panel.component.css',
})
export class BookingPanelComponent {
  protected readonly overlay = inject(OverlayService);
  protected readonly phone = HOTEL_CONTACT.phone;

  protected readonly categories: readonly CategoryTab[] = [
    {
      key: 'rooms',
      label: $localize`:@@layout.booking.rooms:Chambres & Suites`,
      unit: $localize`:@@layout.booking.byNight:À la nuit`,
      image: '/assets/chambre-superieure.webp',
    },
    {
      key: 'apartments',
      label: $localize`:@@layout.booking.apartments:Appartements`,
      unit: $localize`:@@layout.booking.byWeek:À la semaine ou au mois`,
      image: '/assets/studio-romy.webp',
    },
  ];

  /** Catégorie mise en avant (survol ou choix) et type choisi dans la liste. */
  protected readonly activeCategory = signal<BookingCategory>('rooms');
  protected readonly selectedType = signal<BookingCategory | ''>('');

  constructor() {
    const host: HTMLElement = inject(ElementRef).nativeElement;
    const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
    // À l'ouverture, le panneau et son formulaire repartent de leur haut.
    effect(() => {
      if (this.overlay.bookingOpen() && isBrowser) {
        host.querySelector('.booking')?.scrollTo(0, 0);
        host.querySelector('.bk-form')?.scrollTo(0, 0);
      }
    });
  }

  protected choose(category: BookingCategory): void {
    this.selectedType.set(category);
    this.activeCategory.set(category);
  }

  protected onTypeChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (value === 'rooms' || value === 'apartments') {
      this.choose(value);
    } else {
      this.selectedType.set('');
    }
  }
}
