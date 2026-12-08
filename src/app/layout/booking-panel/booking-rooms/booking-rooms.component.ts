import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Subscription } from 'rxjs';
import {
  NARROW_SPACE,
  byCategory,
  categoryLabel,
  formatAmount,
  startingPrice,
} from '../../../core/data/accommodation/accommodation-display';
import { AccommodationCatalogService } from '../../../core/data/accommodation/accommodation-catalog.service';
import {
  Accommodation,
  AccommodationCategory,
} from '../../../core/data/accommodation/accommodation.model';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { OverlayService } from '../../../core/navigation/overlay.service';

/** Ordre des catégories dans le panneau (comme les onglets). */
export const BOOKING_CATEGORIES: readonly AccommodationCategory[] = ['ROOM', 'STUDIO'];

interface RoomButton {
  readonly slug: string;
  readonly name: string;
  readonly price: string;
}

/**
 * Liste des hébergements du panneau « Réserver » (`#bkRooms`), une par catégorie : nom et prix
 * « dès … FCFA / nuit » (ou « / semaine »), comme rysara.js.
 * - Chargée dans le navigateur seulement, au repos (`@defer (on idle)` dans le panneau) : les pages
 *   pré-rendues ne contiennent aucune donnée d'hébergement, et le panneau est fermé au chargement.
 * - Hébergements en ligne seulement (règle « masqué = absent partout ») ; la liste est transmise au
 *   panneau (`loaded`) pour ses onglets et ses listes déroulantes.
 * - API injoignable : nouvel essai à la prochaine ouverture du panneau.
 */
@Component({
  selector: 'div[ry-booking-rooms]',
  templateUrl: './booking-rooms.component.html',
  styleUrl: './booking-rooms.component.css',
  host: { class: 'bk-rooms', id: 'bkRooms', '[attr.aria-busy]': 'loading()' },
})
export class BookingRoomsComponent implements OnInit {
  /** Catégorie affichée (survol ou choix d'un onglet) et hébergement choisi. */
  readonly activeCategory = input.required<AccommodationCategory>();
  readonly selected = input<string>('');
  readonly loaded = output<Accommodation[]>();
  readonly choose = output<Accommodation>();

  private readonly lang = inject(CURRENT_LANG);
  private readonly catalog = inject(AccommodationCatalogService);
  private readonly accommodations = signal<Accommodation[] | null>(null);
  protected readonly loading = signal(false);
  private request: Subscription | null = null;

  private readonly units = {
    night: $localize`:@@layout.booking.night:nuit`,
    week: $localize`:@@layout.booking.week:semaine`,
  };
  private readonly from = $localize`:@@layout.booking.from:dès`;

  protected readonly lists = computed(() => {
    const accommodations = this.accommodations() ?? [];
    return BOOKING_CATEGORIES.map((category) => ({
      category,
      label: categoryLabel(category),
      rooms: byCategory(accommodations, category).map((accommodation) =>
        this.button(accommodation),
      ),
    })).filter((list) => list.rooms.length);
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.request?.unsubscribe());
    // Liste non chargée (API injoignable) : nouvel essai à l'ouverture du panneau.
    const overlay = inject(OverlayService);
    effect(() => {
      if (overlay.bookingOpen() && this.accommodations() === null && !this.loading()) {
        this.load();
      }
    });
  }

  /**
   * Premier chargement ici et non dans le constructeur : une liste déjà en cache (accueil visité)
   * arrive tout de suite, et le panneau n'écoute `loaded` qu'une fois le composant créé.
   */
  ngOnInit(): void {
    this.load();
  }

  protected onChoose(slug: string): void {
    const accommodation = this.accommodations()?.find((item) => item.slug === slug);
    if (accommodation) {
      this.choose.emit(accommodation);
    }
  }

  private load(): void {
    this.request?.unsubscribe();
    this.loading.set(true);
    this.request = this.catalog.online().subscribe({
      next: (accommodations) => {
        this.loading.set(false);
        this.accommodations.set(accommodations);
        this.loaded.emit(accommodations);
      },
      error: () => this.loading.set(false),
    });
  }

  private button(accommodation: Accommodation): RoomButton {
    const price = startingPrice(accommodation);
    return {
      slug: accommodation.slug,
      name: accommodation.name[this.lang],
      price: price
        ? `${this.from} ${formatAmount(price.amount, this.lang, NARROW_SPACE)}${NARROW_SPACE}FCFA / ${this.units[price.unit]}`
        : '',
    };
  }
}
