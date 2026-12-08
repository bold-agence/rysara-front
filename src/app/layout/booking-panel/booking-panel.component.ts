import {
  Component,
  ElementRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { byCategory, categoryLabel } from '../../core/data/accommodation/accommodation-display';
import {
  Accommodation,
  AccommodationCategory,
} from '../../core/data/accommodation/accommodation.model';
import { HOTEL_CONTACT } from '../../core/constants/hotel.constants';
import { OverlayService } from '../../core/navigation/overlay.service';
import { MotionPreferencesService } from '../../core/platform/motion-preferences.service';
import { LocalizedPipe } from '../../shared/pipes/localized.pipe';
import { BOOKING_CATEGORIES, BookingRoomsComponent } from './booking-rooms/booking-rooms.component';

interface CategoryTab {
  readonly key: AccommodationCategory;
  readonly label: string;
  readonly unit: string;
  readonly image: string;
}

/** Sous cette largeur, la liste et le formulaire sont l'un sous l'autre (rysara.css). */
const STACKED_MAX_WIDTH = 900;

/**
 * Panneau « Réserver » : catégories (aperçu au survol, choix au clic), liste des hébergements de la
 * catégorie, formulaire (type, puis hébergement de ce type).
 * - Les hébergements viennent de l'API, chargés au repos dans le navigateur (BookingRoomsComponent) ;
 *   une catégorie sans hébergement en ligne disparaît des onglets et de la liste « Type ».
 * - Le calendrier et l'envoi vers la page Réservation arrivent avec la PR de la réservation.
 * Deux racines, comme le template : le fond (`.booking-backdrop`) et le panneau (`aside.booking`).
 */
@Component({
  selector: 'ry-booking-panel',
  imports: [BookingRoomsComponent, LocalizedPipe],
  templateUrl: './booking-panel.component.html',
  styleUrl: './booking-panel.component.css',
})
export class BookingPanelComponent {
  protected readonly overlay = inject(OverlayService);
  protected readonly phone = HOTEL_CONTACT.phone;
  private readonly motion = inject(MotionPreferencesService);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;

  private readonly tabs: readonly CategoryTab[] = [
    {
      key: 'ROOM',
      label: categoryLabel('ROOM'),
      unit: $localize`:@@layout.booking.byNight:À la nuit`,
      image: '/assets/chambre-superieure.webp',
    },
    {
      key: 'STUDIO',
      label: categoryLabel('STUDIO'),
      unit: $localize`:@@layout.booking.byWeek:À la semaine ou au mois`,
      image: '/assets/studio-romy.webp',
    },
  ];

  /** Hébergements en ligne ; `null` tant que la liste n'est pas chargée. */
  protected readonly accommodations = signal<Accommodation[] | null>(null);

  /** Onglets : tous avant le chargement, puis seulement les catégories qui ont des hébergements. */
  protected readonly categories = computed(() => {
    const accommodations = this.accommodations();
    return accommodations
      ? this.tabs.filter((tab) => byCategory(accommodations, tab.key).length)
      : this.tabs;
  });

  /** Catégorie mise en avant (survol ou choix), type et hébergement choisis dans le formulaire. */
  protected readonly activeCategory = signal<AccommodationCategory>(BOOKING_CATEGORIES[0]);
  protected readonly selectedType = signal<AccommodationCategory | ''>('');
  protected readonly selectedRoom = signal('');

  /** Hébergements du type choisi, pour la liste « Catégorie » (rysara.js : fillRooms). */
  protected readonly typeRooms = computed(() => {
    const type = this.selectedType();
    return type ? byCategory(this.accommodations() ?? [], type) : [];
  });
  protected readonly allOfType = computed(() =>
    this.selectedType() === 'STUDIO'
      ? $localize`:@@layout.booking.allApartments:Tous les appartements`
      : $localize`:@@layout.booking.allRooms:Toutes les chambres`,
  );

  constructor() {
    const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
    // À l'ouverture, le panneau et son formulaire repartent de leur haut.
    effect(() => {
      if (this.overlay.bookingOpen() && isBrowser) {
        this.host.querySelector('.booking')?.scrollTo(0, 0);
        this.host.querySelector('.bk-form')?.scrollTo(0, 0);
      }
    });
  }

  protected onLoaded(accommodations: Accommodation[]): void {
    this.accommodations.set(accommodations);
    // Une catégorie disparue (tout masqué) n'est plus mise en avant ni choisie.
    const keys = this.categories().map((tab) => tab.key);
    if (keys.length && !keys.includes(this.activeCategory())) {
      this.activeCategory.set(keys[0]);
    }
    const type = this.selectedType();
    if (type && !keys.includes(type)) {
      this.selectType('');
    }
    if (this.selectedRoom() && !accommodations.some((item) => item.slug === this.selectedRoom())) {
      this.selectedRoom.set('');
    }
  }

  /** Clic sur un onglet : ce type, sans hébergement précis. */
  protected choose(category: AccommodationCategory): void {
    this.selectType(category);
    this.activeCategory.set(category);
  }

  /** Clic dans la liste : type et hébergement choisis ; sur téléphone, le formulaire vient à l'écran. */
  protected chooseRoom(accommodation: Accommodation): void {
    this.choose(accommodation.category);
    this.selectedRoom.set(accommodation.slug);
    if (window.innerWidth <= STACKED_MAX_WIDTH) {
      this.host
        .querySelector('.bk-form')
        ?.scrollIntoView({ behavior: this.motion.reducedMotion ? 'auto' : 'smooth' });
    }
  }

  protected onTypeChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (value === 'ROOM' || value === 'STUDIO') {
      this.choose(value);
    } else {
      this.selectType('');
    }
  }

  protected onRoomChange(event: Event): void {
    this.selectedRoom.set((event.target as HTMLSelectElement).value);
  }

  /**
   * Nouveau type : la liste « Catégorie » repart de « Toutes les… », ou du seul hébergement du type
   * s'il n'y en a qu'un (pas d'option « Toutes » dans ce cas, comme le template).
   */
  private selectType(type: AccommodationCategory | ''): void {
    this.selectedType.set(type);
    const rooms = this.typeRooms();
    this.selectedRoom.set(rooms.length === 1 ? rooms[0].slug : '');
  }
}
