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
import { Router } from '@angular/router';
import { DEFAULT_SEARCH, bookingParams } from '../../core/booking/booking-query';
import { byCategory, categoryLabel } from '../../core/data/accommodation/accommodation-display';
import {
  Accommodation,
  AccommodationCategory,
} from '../../core/data/accommodation/accommodation.model';
import { HotelInfoStore } from '../../core/data/settings/hotel-info.store';
import { CURRENT_LANG } from '../../core/i18n/current-lang';
import { routerPath } from '../../core/i18n/route-paths';
import { OverlayService } from '../../core/navigation/overlay.service';
import { MotionPreferencesService } from '../../core/platform/motion-preferences.service';
import {
  DateRangeCalendarComponent,
  IsoDate,
} from '../../shared/components/date-range-calendar/date-range-calendar.component';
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
/** Écart entre les champs de dates et le calendrier (template). */
const CALENDAR_GAP = 6;

/** Choix du formulaire, comme dans le template. */
const ADULT_CHOICES = [1, 2, 3, 4] as const;
const CHILD_CHOICES = [0, 1, 2] as const;

/**
 * Panneau « Réserver » : catégories (aperçu au survol, choix au clic), liste des hébergements de la
 * catégorie, formulaire (type, puis hébergement de ce type).
 * - Les hébergements viennent de l'API, chargés au repos dans le navigateur (BookingRoomsComponent) ;
 *   une catégorie sans hébergement en ligne disparaît des onglets et de la liste « Type ».
 * - Dates dans un calendrier sombre d'un mois, placé sous les champs de dates.
 * - « Vérifier les disponibilités » : la page Réservation avec ces choix dans l'adresse ; le panneau
 *   se ferme (le rideau tombe pendant ce temps, comme pour tout changement de page).
 * Deux racines, comme le template : le fond (`.booking-backdrop`) et le panneau (`aside.booking`).
 */
@Component({
  selector: 'ry-booking-panel',
  imports: [BookingRoomsComponent, DateRangeCalendarComponent, LocalizedPipe],
  templateUrl: './booking-panel.component.html',
  styleUrl: './booking-panel.component.css',
})
export class BookingPanelComponent {
  protected readonly overlay = inject(OverlayService);
  /** Téléphone de l'API ; sans lui, pas de ligne « Une question ? ». */
  protected readonly hotel = inject(HotelInfoStore).info;
  private readonly motion = inject(MotionPreferencesService);
  private readonly router = inject(Router);
  private readonly lang = inject(CURRENT_LANG);
  private readonly locale = this.lang === 'en' ? 'en-GB' : 'fr-FR';
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;

  protected readonly adultChoices = ADULT_CHOICES;
  protected readonly childChoices = CHILD_CHOICES;
  protected readonly checkIn = signal<IsoDate>('');
  protected readonly checkOut = signal<IsoDate>('');
  protected readonly adults = signal(DEFAULT_SEARCH.adults);
  protected readonly children = signal(DEFAULT_SEARCH.children);
  protected readonly message = signal('');
  /** Position du calendrier : juste sous les champs de dates (calculée à l'ouverture). */
  protected readonly calendarTop = signal<number | null>(null);
  protected readonly chooseText = $localize`:@@layout.booking.choose:Choisir`;
  protected readonly checkInText = computed(() => this.format(this.checkIn()));
  protected readonly checkOutText = computed(() => this.format(this.checkOut()));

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

  protected readNumber(event: Event): number {
    return Number((event.target as HTMLSelectElement).value);
  }

  /** Bouton de date : le calendrier s'ouvre sous les champs de dates. */
  protected openCalendar(
    calendar: DateRangeCalendarComponent,
    mode: 'in' | 'out',
    dateButton: HTMLElement,
  ): void {
    this.calendarTop.set(dateButton.offsetTop + dateButton.offsetHeight + CALENDAR_GAP);
    calendar.toggle(mode);
  }

  /** Calendrier ouvert : s'il dépasse le bas de l'écran, le panneau défile pour le montrer. */
  protected bringIntoView(calendar: HTMLElement): void {
    if (calendar.getBoundingClientRect().bottom > window.innerHeight - 8) {
      calendar.scrollIntoView({
        block: 'end',
        behavior: this.motion.reducedMotion ? 'auto' : 'smooth',
      });
    }
  }

  protected setDates(checkIn: IsoDate, checkOut: IsoDate): void {
    this.checkIn.set(checkIn);
    this.checkOut.set(checkOut);
    this.message.set('');
  }

  /** La page Réservation avec les choix du panneau (adresse `?in&out&ad&ch&cat&room`). */
  protected submit(event: Event): void {
    event.preventDefault();
    const checkIn = this.checkIn();
    const checkOut = this.checkOut();
    if (checkIn && checkOut && checkOut <= checkIn) {
      this.message.set(
        $localize`:@@layout.booking.datesOrder:La date de départ doit être après la date d'arrivée.`,
      );
      return;
    }
    const queryParams = {
      ...bookingParams({
        ...DEFAULT_SEARCH,
        checkIn,
        checkOut,
        category: this.selectedType() || null,
        accommodation: this.selectedRoom(),
      }),
      // Toujours dans l'adresse : elle l'emporte sur la recherche gardée de l'onglet.
      ad: String(this.adults()),
      ch: String(this.children()),
    };
    this.overlay.closeBooking();
    void this.router.navigate([routerPath('booking', this.lang)], { queryParams });
  }

  private format(iso: IsoDate): string {
    if (!iso) {
      return this.chooseText;
    }
    return new Date(`${iso}T12:00:00`).toLocaleDateString(this.locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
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
