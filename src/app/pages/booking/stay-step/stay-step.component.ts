import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { ADULT_CHOICES, CHILD_CHOICES, ROOM_CHOICES } from '../../../core/booking/booking-query';
import { categoryLabel } from '../../../core/data/accommodation/accommodation-display';
import { AccommodationCategory } from '../../../core/data/accommodation/accommodation.model';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { SmoothScrollService } from '../../../core/scroll/smooth-scroll.service';
import {
  CalendarMode,
  DateRangeCalendarComponent,
} from '../../../shared/components/date-range-calendar/date-range-calendar.component';
import {
  BookingEmptyComponent,
  BookingEmptyReason,
} from '../booking-empty/booking-empty.component';
import { BookingExtrasComponent } from '../booking-extras/booking-extras.component';
import { BookingSort, roomsLeft } from '../booking-list';
import { BookingPagesComponent } from '../booking-pages/booking-pages.component';
import { BookingStore } from '../booking.store';
import {
  cardInfo,
  cardPrice,
  categoryName,
  countDetails,
  countText,
  formatDate,
  minimumNightsText,
  rangeText,
  roomsLeftText,
} from '../booking-texts';
import { RoomCardComponent, RoomCardView } from '../room-card/room-card.component';

/** Largeur à partir de laquelle le calendrier de la page montre deux mois (template : 760 px). */
const CALENDAR_TWO_MONTHS_FROM = 760;
/** Jusqu'à cette largeur, les dates des champs sont écrites en court (template : 640 px). */
const SHORT_DATES_MAX_WIDTH = 640;
/** Photos chargées tout de suite (les premières cartes, visibles sans défiler). */
const EAGER_IMAGES = 2;

interface CategoryTab {
  readonly key: AccommodationCategory | null;
  readonly label: string;
  readonly count: number;
}

/**
 * Étape Séjour (`section.res-step`) : dates (calendrier), chambres, adultes, enfants ; onglets et
 * tri ; liste des hébergements qui conviennent (cartes, pagination, ou encadré quand elle est vide) ;
 * services ; message ; « Continuer ».
 * - La liste est un groupe radio : un seul arrêt de tabulation, les flèches changent le choix.
 * - Les montants viennent de l'API (disponibilités) ; sans dates, le prix « dès » du catalogue.
 */
@Component({
  selector: 'section[ry-stay-step]',
  imports: [
    DateRangeCalendarComponent,
    RoomCardComponent,
    BookingPagesComponent,
    BookingEmptyComponent,
    BookingExtrasComponent,
  ],
  templateUrl: './stay-step.component.html',
  styleUrl: './stay-step.component.css',
  host: { class: 'res-step on', 'data-step': '1', 'aria-labelledby': 't1' },
})
export class StayStepComponent {
  protected readonly store = inject(BookingStore);
  private readonly lang = inject(CURRENT_LANG);
  private readonly scroll = inject(SmoothScrollService);

  protected readonly choices = {
    rooms: ROOM_CHOICES,
    adults: ADULT_CHOICES,
    children: CHILD_CHOICES,
  };
  protected readonly calendarTwoMonthsFrom = CALENDAR_TWO_MONTHS_FROM;

  private readonly calendar = viewChild.required(DateRangeCalendarComponent);
  private readonly inButton = viewChild.required<ElementRef<HTMLElement>>('inButton');
  private readonly countBox = viewChild.required<ElementRef<HTMLElement>>('countBox');
  private readonly roomsBox = viewChild<ElementRef<HTMLElement>>('roomsBox');

  /** Choix en cours dans le calendrier (`in`, `out`), ou null s'il est fermé. */
  readonly calendarMode = computed<CalendarMode | null>(() => this.calendar().mode());

  /** Dates des champs en format court sur téléphone (lu après l'hydratation). */
  private readonly shortDates = signal(false);
  /** Champ de date signalé par « Continuer » ; effacé dès que les dates changent. */
  protected readonly invalidDate = linkedSignal<readonly [string, string], CalendarMode | null>({
    source: () => [this.store.search().checkIn, this.store.search().checkOut] as const,
    computation: () => null,
  });

  protected readonly choose = $localize`:@@booking.filters.choose:Choisir`;
  protected readonly continueText = $localize`:@@booking.continue:Continuer`;
  /** Tri par prix : seulement avec des dates (le prix du séjour vient alors de l'API). */
  protected readonly sortLabels = {
    reco: $localize`:@@booking.sort.reco:Recommandés`,
    asc: $localize`:@@booking.sort.asc:Prix croissant`,
    desc: $localize`:@@booking.sort.desc:Prix décroissant`,
    m2: $localize`:@@booking.sort.m2:Les plus grands`,
    needsDates: $localize`:@@booking.sort.needsDates:Choisissez vos dates pour trier par prix`,
  };
  protected readonly checkInText = computed(() => this.fieldDate(this.store.search().checkIn));
  protected readonly checkOutText = computed(() => this.fieldDate(this.store.search().checkOut));

  protected readonly tabs = computed<CategoryTab[]>(() => {
    const counts = this.store.list().counts;
    return [
      { key: null, label: $localize`:@@booking.tabs.all:Tous`, count: counts.all },
      ...this.store.categories().map((category) => ({
        key: category,
        label: categoryLabel(category),
        count: counts[category],
      })),
    ];
  });

  protected readonly count = computed(() => {
    const list = this.store.list();
    const search = this.store.search();
    return {
      main: countText(list.visible.length, search.category),
      details: countDetails(
        {
          checkIn: search.checkIn,
          checkOut: search.checkOut,
          nights: this.store.nights(),
          adults: search.adults,
          children: search.children,
          unavailable: list.unavailable,
          tooSmall: list.tooSmall,
          checking: this.store.checkingAvailability(),
        },
        this.lang,
      ),
      range: rangeText(list.start, list.pageItems.length, list.visible.length),
    };
  });

  protected readonly cards = computed<RoomCardView[]>(() => {
    const nights = this.store.nights();
    const rooms = this.store.search().rooms;
    const prices = this.store.availabilityForPrices();
    const free = this.store.availabilityForFilter();
    return this.store.list().pageItems.map((accommodation) => {
      const entry = prices?.get(accommodation.slug);
      const price = cardPrice(accommodation, entry, nights, rooms, this.lang);
      const left = roomsLeft(accommodation, free);
      return {
        slug: accommodation.slug,
        image: accommodation.cover?.path ?? null,
        category: categoryName(accommodation.category),
        name: accommodation.name[this.lang],
        info: cardInfo(accommodation, this.lang),
        left: left === null ? null : roomsLeftText(left),
        price,
        minimum: price.minimumNights && entry ? minimumNightsText(entry.minimumNights) : null,
      };
    });
  });

  /**
   * Clé de la liste (rysara.js : lastKey) : hébergements de la page dans l'ordre, nuits et page.
   * Quand elle change (tri, onglet, dates, page), les cartes sont recréées et leur animation d'entrée
   * rejoue, comme dans le template ; choisir une carte ne la change pas. Les chambres libres du
   * template n'y sont pas : elles arrivent après les dates et feraient rejouer l'animation deux fois
   * (le contenu des cartes, lui, suit).
   */
  protected readonly listKey = computed(() => {
    const list = this.store.list();
    const items = list.pageItems.map((item) => item.slug).join();
    return `${items}|${this.store.nights()}|${list.page}`;
  });

  /** Encadré à la place de la liste : disponibilités non vérifiées, ou liste vide. */
  protected readonly emptyReason = computed<BookingEmptyReason | null>(() =>
    this.store.availabilityFailed() ? 'availability' : this.store.list().empty,
  );

  /** Carte qui reçoit la tabulation : celle choisie, sinon la première de la page. */
  protected readonly focusSlug = computed(() => {
    const cards = this.cards();
    const chosen = this.store.search().accommodation;
    return cards.some((card) => card.slug === chosen) ? chosen : (cards[0]?.slug ?? '');
  });

  protected readonly eagerImages = EAGER_IMAGES;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const query = matchMedia(`(max-width: ${SHORT_DATES_MAX_WIDTH}px)`);
      const update = () => this.shortDates.set(query.matches);
      update();
      query.addEventListener('change', update);
      destroyRef.onDestroy(() => query.removeEventListener('change', update));
    });
  }

  // ── Filtres

  protected readNumber(event: Event): number {
    return Number((event.target as HTMLSelectElement).value);
  }

  protected setCheckIn(checkIn: string): void {
    const checkOut = this.store.search().checkOut;
    this.store.setDates(checkIn, checkIn && checkOut > checkIn ? checkOut : '');
  }

  protected setCheckOut(checkOut: string): void {
    this.store.setDates(this.store.search().checkIn, checkOut);
  }

  protected setSort(event: Event): void {
    this.store.setSort((event.target as HTMLSelectElement).value as BookingSort);
  }

  /** Calendrier ouvert : il est amené entièrement à l'écran (sous l'en-tête). */
  protected bringCalendarIntoView(calendar: HTMLElement): void {
    const box = calendar.getBoundingClientRect();
    const header = this.scroll.headerHeight();
    if (box.bottom > window.innerHeight - 12 || box.top < header) {
      const top = this.inButton().nativeElement.getBoundingClientRect().top;
      this.scroll.scrollToY(window.scrollY + top - header - 16, 0.8);
    }
  }

  // ── Liste

  protected onEmptyFix(reason: BookingEmptyReason): void {
    if (reason === 'category') {
      this.store.showAllCategories();
    } else if (reason === 'capacity') {
      this.store.backToTwoAdults();
    } else if (reason === 'availability') {
      this.store.retryAvailability();
    }
  }

  protected goToPage(page: number): void {
    this.store.setPage(page);
    this.scrollToList();
  }

  /** Groupe radio : flèches (suivant, précédent, en boucle), Début et Fin choisissent une carte. */
  protected onRoomsKeydown(event: KeyboardEvent): void {
    const cards = this.cards();
    const current = cards.findIndex(
      (card) =>
        card.slug === (event.target as HTMLElement).closest<HTMLElement>('.rroom')?.dataset['slug'],
    );
    if (current < 0) {
      return;
    }
    const last = cards.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: current === last ? 0 : current + 1,
      ArrowRight: current === last ? 0 : current + 1,
      ArrowUp: current === 0 ? last : current - 1,
      ArrowLeft: current === 0 ? last : current - 1,
      Home: 0,
      End: last,
    };
    const next = moves[event.key];
    if (next === undefined) {
      return;
    }
    event.preventDefault();
    const slug = cards[next].slug;
    this.store.selectAccommodation(slug);
    this.roomsBox()?.nativeElement.querySelector<HTMLElement>(`[data-slug="${slug}"]`)?.focus();
  }

  // ── « Continuer »

  /** Vérifie l'étape : ouvre le calendrier, signale la liste, ou passe aux coordonnées. */
  continue(): void {
    switch (this.store.checkStay()) {
      case 'dates': {
        const mode: CalendarMode = this.store.search().checkIn ? 'out' : 'in';
        this.invalidDate.set(mode);
        this.calendar().open(mode);
        return;
      }
      case 'accommodation':
        this.alertRooms();
        this.scrollToList();
        return;
      case 'waiting':
        return;
      case 'ok':
        this.calendar().close();
        this.store.goTo('details');
    }
  }

  /** La liste clignote (contour rouge) : rejouée à chaque appui. */
  private alertRooms(): void {
    const rooms = this.roomsBox()?.nativeElement;
    if (!rooms) {
      return;
    }
    rooms.classList.remove('is-alert');
    void rooms.offsetWidth;
    rooms.classList.add('is-alert');
  }

  /** Le compte de la liste est amené en haut de l'écran s'il est hors de vue. */
  private scrollToList(): void {
    const header = this.scroll.headerHeight() + 16;
    const top = this.countBox().nativeElement.getBoundingClientRect().top;
    if (top < header || top > window.innerHeight * 0.6) {
      this.scroll.scrollToY(window.scrollY + top - header, 0.9);
    }
  }

  private fieldDate(iso: string): string {
    return iso
      ? formatDate(iso, this.lang, this.shortDates() ? 'fieldShort' : 'field')
      : this.choose;
  }
}
