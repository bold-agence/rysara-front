import {
  DestroyRef,
  Injectable,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import {
  Observable,
  TimeoutError,
  catchError,
  distinctUntilChanged,
  map,
  of,
  startWith,
  switchMap,
  timeout,
  timer,
} from 'rxjs';
import {
  BookingSearch,
  BookingStep,
  BOOKING_STEPS,
  DEFAULT_SEARCH,
  bookingParams,
  hasSearchParams,
  nightsBetween,
  parseSearch,
  parseStep,
  sameSearch,
  todayInDakar,
} from '../../core/booking/booking-query';
import {
  Accommodation,
  AccommodationCategory,
} from '../../core/data/accommodation/accommodation.model';
import { HotelInfoStore } from '../../core/data/settings/hotel-info.store';
import { StayAvailability } from '../../core/data/availability/availability.model';
import { AvailabilityService } from '../../core/data/availability/availability.service';
import { Extra } from '../../core/data/extra/extra.model';
import {
  ExtraChoice,
  ReservationRequest,
  ReservationResult,
  ReservationStay,
  StayQuote,
} from '../../core/data/reservation/reservation.model';
import { ReservationService } from '../../core/data/reservation/reservation.service';
import { ApiError, toApiError } from '../../core/http/api-error';
import { apiErrorMessage, fieldErrorMessage } from '../../core/http/api-error-messages';
import { CURRENT_LANG } from '../../core/i18n/current-lang';
import { BrowserStorageService } from '../../core/platform/browser-storage.service';
import { STORAGE_KEYS } from '../../core/platform/storage-keys';
import { optionalText } from '../../core/forms/field-patterns';
import {
  DetailsProblem,
  EMPTY_DETAILS,
  GuestDetails,
  GuestField,
  detailsProblems,
  firstField,
  isGuestField,
} from './booking-details';
import { BOOKING_SORTS, BookingSort, PRICE_SORTS, buildRoomList, pageOf } from './booking-list';
import { money, onQuoteText, startingPriceText, withServicesText } from './booking-texts';

/** Attente après le dernier changement avant de demander un devis (comme prévu par l'API). */
export const QUOTE_DEBOUNCE_MS = 250;
/** Un devis déjà reçu est réutilisé pendant ce temps (retour à un choix précédent). */
const QUOTE_CACHE_MS = 60_000;

/**
 * Attente maximale de la réponse à une demande. L'API enregistre la demande puis envoie les e-mails
 * avant de répondre : au-delà, la demande est peut-être partie (le visiteur en est prévenu).
 */
export const REQUEST_TIMEOUT_MS = 30_000;

/** Demande envoyée : ce qu'affiche l'étape Merci (aussi après un rechargement de la page). */
export interface DoneBooking {
  readonly firstName: string;
  readonly result: ReservationResult;
}

/**
 * Ce qui est gardé dans sessionStorage (onglet courant seulement). Les coordonnées n'y sont jamais :
 * après l'envoi, seuls le prénom et la réponse de l'API (référence, montants) y restent.
 */
interface SavedBooking {
  readonly search: BookingSearch;
  readonly extras: readonly string[];
  /** Jours choisis pour les services par jour (code → jours), seulement ceux changés. */
  readonly extraDays?: ExtraDays;
  readonly sort: BookingSort;
  readonly reached: BookingStep;
  readonly done?: DoneBooking;
}

/** Jours choisis par le visiteur pour les services facturés par jour (code → jours). */
export type ExtraDays = Readonly<Record<string, number>>;

/**
 * Un service coché, avec ses jours : un nombre pour un service facturé par jour quand les dates
 * sont choisies (de 1 au nombre de nuits), null sinon.
 */
export interface ChosenExtra {
  readonly extra: Extra;
  readonly days: number | null;
}

/** Résultat de « Vérifier ma demande » : `ok`, ou ce qui reçoit le focus. */
export type DetailsCheck = 'ok' | GuestField | 'terms';

/** Disponibilités d'un séjour, avec la requête qui les a données. */
interface AvailabilityState {
  readonly status: 'idle' | 'loading' | 'ready' | 'error';
  readonly checkIn: string;
  readonly checkOut: string;
  readonly roomCount: number;
  readonly map: ReadonlyMap<string, StayAvailability> | null;
}

/** Devis du séjour choisi, avec sa clé (le séjour exact qui l'a donné). */
interface QuoteState {
  readonly status: 'idle' | 'loading' | 'ready' | 'error';
  readonly key: string;
  readonly quote: StayQuote | null;
  readonly error: ApiError | null;
}

/** Estimation affichée dans le récapitulatif et la barre du bas. */
export interface Estimate {
  readonly text: string;
  /** Montant du séjour affiché (FCFA, de l'API) ; null = sur devis, sans dates ou pas encore connu. */
  readonly amount: number | null;
  /** Un devis plus récent est attendu : le texte affiché est l'ancien. */
  readonly pending: boolean;
  /** Devis de l'API correspondant au séjour affiché (lignes des services), s'il est là. */
  readonly quote: StayQuote | null;
}

/** Résultat de « Continuer » à l'étape Séjour. */
export type StayCheck = 'ok' | 'dates' | 'accommodation' | 'waiting';

const IDLE_AVAILABILITY: AvailabilityState = {
  status: 'idle',
  checkIn: '',
  checkOut: '',
  roomCount: 1,
  map: null,
};

const stepIndex = (step: BookingStep) => BOOKING_STEPS.indexOf(step);

function readerOf(params: ParamMap) {
  return (name: string) => params.get(name);
}

/** Clé d'une adresse : ses paramètres triés (pour reconnaître une adresse écrite par le store). */
function paramsKey(params: Record<string, string>): string {
  return Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');
}

function paramMapKey(params: ParamMap): string {
  return paramsKey(Object.fromEntries(params.keys.map((key) => [key, params.get(key) ?? ''])));
}

/**
 * État de la réservation, en signaux (une instance par page Réservation).
 *
 * - **Adresse** : la recherche (dates, chambres, invités, onglet, hébergement) et l'étape. Un filtre
 *   réécrit l'adresse sans nouvelle entrée d'historique ; un changement d'étape en ajoute une (le
 *   bouton Retour du navigateur revient à l'étape précédente). Une adresse qui change sans le store
 *   (retour arrière, panneau « Réserver » ouvert sur cette page) est relue.
 * - **sessionStorage** (`rysara-resa`) : recherche, services (et leurs jours), tri, étape atteinte. Lu après
 *   l'hydratation ; il complète l'adresse (qui l'emporte pour la recherche), ou la remplace si
 *   l'adresse est nue (lien « Réserver » du menu).
 * - **API** : disponibilités dès que les dates sont choisies, devis 250 ms après le dernier
 *   changement. Navigateur seulement ; aucun prix n'est calculé ici, les montants viennent de l'API.
 */
@Injectable()
export class BookingStore {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly storage = inject(BrowserStorageService);
  private readonly availabilityApi = inject(AvailabilityService);
  private readonly reservationApi = inject(ReservationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly lang = inject(CURRENT_LANG);
  /** Téléphone cité par les messages d'erreur d'envoi (sans lui, le message ne le cite pas). */
  private readonly hotel = inject(HotelInfoStore).info;
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly today = todayInDakar();

  /** Hébergements en ligne (resolver) et services en ligne. */
  readonly accommodations = signal<readonly Accommodation[]>([]);
  readonly extrasCatalog = signal<readonly Extra[]>([]);

  readonly search = signal<BookingSearch>(DEFAULT_SEARCH);
  /** Codes des services cochés. */
  readonly extras = signal<readonly string[]>([]);
  /**
   * Jours changés par le visiteur (services par jour cochés). Un service absent d'ici prend le
   * nombre de nuits ; une valeur au-delà des nuits (dates raccourcies) est ramenée aux nuits.
   */
  readonly extraDays = signal<ExtraDays>({});
  readonly sort = signal<BookingSort>('reco');
  readonly page = signal(1);
  readonly step = signal<BookingStep>('stay');
  /** Étape la plus avancée atteinte (boutons des étapes). */
  readonly reached = signal<BookingStep>('stay');
  /** Message de l'étape Séjour (zone `role="alert"`), vide s'il n'y en a pas. */
  readonly stayMessage = signal('');

  /** Coordonnées saisies (mémoire seulement), conditions acceptées, champ piège. */
  readonly details = signal<GuestDetails>(EMPTY_DETAILS);
  readonly termsAccepted = signal(false);
  readonly honeypot = signal('');
  /** Champs en erreur (contrôle du site ou réponse de l'API), avec leur code. */
  readonly fieldErrors = signal<Partial<Record<GuestField, string>>>({});
  /** Messages des étapes Coordonnées et Vérification. */
  readonly detailsMessage = signal('');
  readonly reviewMessage = signal('');
  /** Demande en cours d'envoi : un seul envoi à la fois. */
  readonly sending = signal(false);
  /** Demande envoyée (étape Merci). */
  readonly done = signal<DoneBooking | null>(null);

  /** Vrai une fois l'hydratation faite et sessionStorage lu (appels à l'API permis). */
  private readonly ready = signal(false);
  private readonly availabilityRetry = signal(0);
  private readonly availabilityState = signal<AvailabilityState>(IDLE_AVAILABILITY);
  private readonly quoteState = signal<QuoteState>({
    status: 'idle',
    key: '',
    quote: null,
    error: null,
  });
  private readonly quoteCache = new Map<
    string,
    { readonly at: number; readonly quote: StayQuote }
  >();
  /** Dernière adresse écrite par le store (pour ne pas la relire comme un changement extérieur). */
  private lastWrittenKey: string | null = null;
  /** Le prochain changement d'adresse est un changement d'étape : nouvelle entrée d'historique. */
  private pushNextUrl = false;

  readonly nights = computed(() => nightsBetween(this.search().checkIn, this.search().checkOut));
  readonly hasDates = computed(() => this.nights() > 0);

  /** Tri par prix possible (le prix du séjour vient de l'API, avec les dates). */
  readonly priceSortEnabled = this.hasDates;
  readonly effectiveSort = computed<BookingSort>(() =>
    !this.hasDates() && PRICE_SORTS.includes(this.sort()) ? 'reco' : this.sort(),
  );

  /** Disponibilités des dates affichées (quel que soit le nombre de chambres) : pour le filtre. */
  readonly availabilityForFilter = computed(() => {
    const state = this.availabilityState();
    const { checkIn, checkOut } = this.search();
    return this.hasDates() && state.map && state.checkIn === checkIn && state.checkOut === checkOut
      ? state.map
      : null;
  });

  /** Disponibilités du séjour exact affiché (dates et chambres) : pour les prix des cartes. */
  readonly availabilityForPrices = computed(() => {
    const state = this.availabilityState();
    return this.availabilityForFilter() && state.roomCount === this.search().rooms
      ? state.map
      : null;
  });

  /** Disponibilités en cours de chargement pour les dates affichées (premier chargement compris). */
  readonly checkingAvailability = computed(
    () => this.hasDates() && !this.availabilityForPrices() && !this.availabilityFailed(),
  );

  readonly availabilityFailed = computed(() => {
    const state = this.availabilityState();
    const { checkIn, checkOut, rooms } = this.search();
    return (
      this.hasDates() &&
      state.status === 'error' &&
      state.checkIn === checkIn &&
      state.checkOut === checkOut &&
      state.roomCount === rooms
    );
  });

  /** Étape Merci : le séjour envoyé reste affiché tel quel (plus de disponibilités ni de devis). */
  readonly finished = computed(() => this.step() === 'done' && !!this.done());

  readonly list = computed(() => {
    const search = this.search();
    return buildRoomList({
      accommodations: this.accommodations(),
      availability: this.availabilityForFilter(),
      rooms: search.rooms,
      adults: search.adults,
      children: search.children,
      category: search.category,
      sort: this.effectiveSort(),
      page: this.page(),
    });
  });

  /** Onglets : tous, puis chaque catégorie qui a des hébergements en ligne. */
  readonly categories = computed<AccommodationCategory[]>(() =>
    (['ROOM', 'STUDIO'] as const).filter((category) =>
      this.accommodations().some((item) => item.category === category),
    ),
  );

  /** Hébergement choisi, s'il convient encore (capacité, chambres libres) ; à l'étape Merci, celui envoyé. */
  readonly selected = computed<Accommodation | null>(() => {
    const slug = this.search().accommodation;
    if (!slug) {
      return null;
    }
    const pool = this.finished() ? this.accommodations() : this.list().eligible;
    return pool.find((item) => item.slug === slug) ?? null;
  });

  /** Services cochés, dans l'ordre du catalogue. */
  readonly selectedExtras = computed(() => {
    const codes = this.extras();
    return this.extrasCatalog().filter((extra) => codes.includes(extra.code));
  });

  /**
   * Services cochés avec leurs jours : un service facturé par jour (quel qu'il soit) prend les jours
   * choisis, sinon le nombre de nuits, toujours de 1 au nombre de nuits. Sans dates : pas de jours.
   */
  readonly chosenExtras = computed<readonly ChosenExtra[]>(() => {
    const nights = this.nights();
    const chosen = this.extraDays();
    return this.selectedExtras().map((extra) => ({
      extra,
      days:
        extra.billing === 'PER_DAY' && nights > 0
          ? Math.min(Math.max(chosen[extra.code] ?? nights, 1), nights)
          : null,
    }));
  });

  /** Les services tels que l'API les attend : code seul, ou `{ code, days }` (service par jour). */
  private readonly extraChoices = computed<ExtraChoice[]>(() =>
    this.chosenExtras().map(({ extra, days }) =>
      days === null ? extra.code : { code: extra.code, days },
    ),
  );

  /** Le séjour à chiffrer (dates et hébergement choisis), ou null. */
  private readonly stayToQuote = computed<ReservationStay | null>(() => {
    const accommodation = this.selected();
    const search = this.search();
    if (!accommodation || !this.hasDates() || this.availabilityFailed() || this.finished()) {
      return null;
    }
    return {
      accommodation: accommodation.slug,
      checkIn: search.checkIn,
      checkOut: search.checkOut,
      roomCount: search.rooms,
      adults: search.adults,
      children: search.children,
      extras: this.extraChoices(),
    };
  });
  private readonly quoteKey = computed(() => {
    const stay = this.stayToQuote();
    return stay ? JSON.stringify(stay) : '';
  });

  /** Devis du séjour affiché, s'il est arrivé. */
  readonly quote = computed(() => {
    const state = this.quoteState();
    return state.status === 'ready' && state.key === this.quoteKey() ? state.quote : null;
  });

  /** Le devis a échoué pour le séjour affiché (message déjà posé). */
  readonly quoteFailed = computed(() => {
    const state = this.quoteState();
    return state.status === 'error' && state.key === this.quoteKey();
  });

  /**
   * Estimation (récapitulatif, barre du bas) : le montant du devis ; en l'attendant, le montant de la
   * liste s'il n'y a pas de service (c'est le même), sinon l'estimation précédente.
   */
  readonly estimate = linkedSignal<Estimate | null, Estimate | null>({
    source: () => this.computeEstimate(),
    computation: (next, previous) =>
      next?.pending && previous?.value ? { ...previous.value, pending: true } : next,
  });

  constructor() {
    this.watchUrl();
    this.fetchAvailability();
    this.fetchQuote();
    this.keepSelectionValid();
    if (this.isBrowser) {
      effect(() => {
        if (this.ready()) {
          this.save();
        }
      });
      effect(() => {
        if (this.ready()) {
          this.writeUrl();
        }
      });
    }
  }

  /**
   * Hébergements et services en ligne (resolver), puis recherche et étape lues dans l'adresse. Appelé
   * par la page, aussi pendant le rendu serveur.
   */
  init(accommodations: readonly Accommodation[], extras: readonly Extra[]): void {
    this.accommodations.set(accommodations);
    this.extrasCatalog.set(extras);
    this.applyUrl(this.route.snapshot.queryParamMap, false);
  }

  /** Hydratation terminée : lecture de sessionStorage, puis appels à l'API. */
  start(): void {
    if (!this.isBrowser || untracked(this.ready)) {
      return;
    }
    const params = readerOf(this.route.snapshot.queryParamMap);
    const urlStep = parseStep(params);
    let saved = this.readSaved();
    if (saved?.done) {
      // Demande déjà envoyée : l'étape Merci se réaffiche (rechargement) ; toute autre arrivée sur la
      // page commence une nouvelle demande.
      if (urlStep === 'done') {
        this.done.set(saved.done);
      } else {
        this.storage.removeSession(STORAGE_KEYS.booking);
        saved = null;
      }
    }
    const urlHasSearch = hasSearchParams(params);
    if (saved) {
      const search = urlHasSearch ? this.search() : saved.search;
      if (!urlHasSearch) {
        this.search.set(this.cleanSaved(saved.search));
      }
      if (saved.search.accommodation === search.accommodation) {
        this.extras.set(saved.extras);
        this.extraDays.set(saved.extraDays ?? {});
      }
      this.sort.set(saved.sort);
      this.reached.set(saved.reached);
    }
    this.page.set(this.initialPage());
    // L'étape de l'adresse, relue : le rendu serveur a pu la ramener en arrière (Merci, Vérification).
    this.step.set(this.allowedStep(urlStep));
    this.raiseReached(this.step());
    this.ready.set(true);
  }

  // ── Actions de l'étape Séjour

  setDates(checkIn: string, checkOut: string): void {
    this.updateSearch({ checkIn, checkOut: checkIn ? checkOut : '' });
  }

  setRooms(rooms: number): void {
    this.updateSearch({ rooms });
  }

  setAdults(adults: number): void {
    this.updateSearch({ adults });
  }

  setChildren(children: number): void {
    this.updateSearch({ children });
  }

  setCategory(category: AccommodationCategory | null): void {
    this.updateSearch({ category });
  }

  setSort(sort: BookingSort): void {
    if (BOOKING_SORTS.includes(sort)) {
      this.sort.set(sort);
      this.page.set(1);
    }
  }

  setPage(page: number): void {
    this.page.set(page);
  }

  /** Clic sur une carte : la choisit, ou la retire si elle l'était déjà (template). */
  toggleAccommodation(slug: string): void {
    const next = this.search().accommodation === slug ? '' : slug;
    this.search.update((search) => ({ ...search, accommodation: next }));
    this.stayMessage.set('');
  }

  /** Flèches du clavier dans la liste : choisit cet hébergement (sans le retirer). */
  selectAccommodation(slug: string): void {
    this.search.update((search) => ({ ...search, accommodation: slug }));
    this.stayMessage.set('');
  }

  /** Coche ou décoche un service ; décoché, il oublie ses jours (recoché : le nombre de nuits). */
  toggleExtra(code: string, checked: boolean): void {
    const codes = this.extras().filter((item) => item !== code);
    this.extras.set(checked ? [...codes, code] : codes);
    if (!checked) {
      this.forgetDays([code]);
    }
  }

  /** Champ « Jours » d'un service par jour coché : de 1 au nombre de nuits (sinon ignoré). */
  setExtraDays(code: string, days: number): void {
    const known = this.chosenExtras().some(
      (item) => item.extra.code === code && item.days !== null,
    );
    if (known && Number.isInteger(days) && days >= 1 && days <= this.nights()) {
      this.extraDays.update((chosen) => ({ ...chosen, [code]: days }));
    }
  }

  private forgetDays(codes: readonly string[]): void {
    if (codes.some((code) => code in this.extraDays())) {
      this.extraDays.update((chosen) =>
        Object.fromEntries(Object.entries(chosen).filter(([code]) => !codes.includes(code))),
      );
    }
  }

  /** « Voir tous les hébergements » : l'onglet Tous. */
  showAllCategories(): void {
    this.setCategory(null);
  }

  /** « Revenir à 2 adultes » (template : 2 adultes, 1 enfant au plus). */
  backToTwoAdults(): void {
    const search = this.search();
    this.updateSearch({ adults: 2, children: Math.min(search.children, 1) });
  }

  /** « Réinitialiser » : tout revient aux valeurs par défaut. */
  reset(): void {
    this.search.set(DEFAULT_SEARCH);
    this.extras.set([]);
    this.extraDays.set({});
    this.sort.set('reco');
    this.page.set(1);
    this.stayMessage.set('');
  }

  retryAvailability(): void {
    this.availabilityRetry.update((value) => value + 1);
  }

  /** « Continuer » à l'étape Séjour : ce qui manque, ou `ok` (l'étape Coordonnées s'ouvre). */
  checkStay(): StayCheck {
    if (!this.hasDates()) {
      this.stayMessage.set(
        $localize`:@@booking.error.datesMissing:Choisissez vos dates d'arrivée et de départ.`,
      );
      return 'dates';
    }
    if (!this.selected()) {
      this.stayMessage.set(
        $localize`:@@booking.error.pickRoom:Choisissez un hébergement dans la liste.`,
      );
      return 'accommodation';
    }
    if (!this.availabilityForPrices()) {
      this.stayMessage.set(
        this.availabilityFailed()
          ? $localize`:@@booking.error.availabilityFailed:Les disponibilités n'ont pas pu être vérifiées. Réessayez dans un instant, ou appelez l'hôtel.`
          : $localize`:@@booking.error.checking:Vérification des disponibilités en cours, un instant…`,
      );
      return 'waiting';
    }
    this.stayMessage.set('');
    return 'ok';
  }

  /** Va à une étape déjà atteinte, ou à la suivante si elle est permise. */
  goTo(step: BookingStep): boolean {
    if (this.allowedStep(step) !== step) {
      return false;
    }
    if (step !== this.step()) {
      this.pushNextUrl = true;
      this.step.set(step);
    }
    this.raiseReached(step);
    return true;
  }

  // ── Étapes Coordonnées et Vérification

  setDetail(field: GuestField, value: string): void {
    this.details.update((details) => ({ ...details, [field]: value }));
    if (this.fieldErrors()[field]) {
      this.fieldErrors.update((errors) => {
        const next = { ...errors };
        delete next[field];
        return next;
      });
    }
  }

  setTermsAccepted(accepted: boolean): void {
    this.termsAccepted.set(accepted);
  }

  /** Champ piège : un visiteur ne le voit pas ; un robot qui le remplit reçoit une réponse vide. */
  setHoneypot(value: string): void {
    this.honeypot.set(value);
  }

  /**
   * « Vérifier ma demande » (rysara.js : check(3)) : champs obligatoires, forme de l'e-mail et du
   * téléphone, conditions acceptées. Renvoie `ok`, ou ce qui doit recevoir le focus.
   */
  checkDetails(): DetailsCheck {
    const problems = detailsProblems(this.details());
    const first = firstField(problems);
    this.fieldErrors.set(problems);
    if (first) {
      this.detailsMessage.set(detailsMessage(problems));
      return first;
    }
    if (!this.termsAccepted()) {
      this.detailsMessage.set(
        $localize`:@@booking.error.terms:Merci d'accepter les conditions générales.`,
      );
      return 'terms';
    }
    this.detailsMessage.set('');
    return 'ok';
  }

  /**
   * « Envoyer ma demande » : POST /api/reservations. Un seul envoi à la fois (le bouton est désactivé
   * et un second appel est ignoré) ; aucun envoi une fois la demande partie.
   */
  send(): void {
    if (this.sending() || this.done() || this.step() !== 'review') {
      return;
    }
    const request = this.buildRequest();
    if (!request) {
      return;
    }
    const firstName = request.firstName;
    this.sending.set(true);
    this.reviewMessage.set('');
    this.reservationApi
      .request(request)
      .pipe(timeout({ first: REQUEST_TIMEOUT_MS }), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.sending.set(false);
          this.onSent({ firstName, result });
        },
        error: (error: unknown) => {
          this.sending.set(false);
          this.onSendError(error);
        },
      });
  }

  private buildRequest(): ReservationRequest | null {
    const accommodation = this.selected();
    const search = this.search();
    if (!accommodation || !this.hasDates()) {
      return null;
    }
    const details = this.details();
    const honeypot = this.honeypot();
    return {
      accommodation: accommodation.slug,
      checkIn: search.checkIn,
      checkOut: search.checkOut,
      roomCount: search.rooms,
      adults: search.adults,
      children: search.children,
      extras: this.extraChoices(),
      firstName: details.firstName.trim(),
      lastName: details.lastName.trim(),
      email: details.email.trim(),
      phone: details.phone.trim(),
      country: optionalText(details.country),
      language: this.lang,
      arrivalTime: optionalText(details.arrivalTime),
      message: optionalText(details.message),
      // Envoyé seulement s'il est rempli (robot) : l'API répond alors sans rien enregistrer.
      ...(honeypot ? { website: honeypot } : {}),
    };
  }

  /** Demande enregistrée : étape Merci ; les coordonnées sont oubliées. */
  private onSent(done: DoneBooking): void {
    this.done.set(done);
    this.details.set(EMPTY_DETAILS);
    this.termsAccepted.set(false);
    this.honeypot.set('');
    this.fieldErrors.set({});
    this.goTo('done');
  }

  private forgetDone(): void {
    this.done.set(null);
    this.details.set(EMPTY_DETAILS);
    this.termsAccepted.set(false);
    this.fieldErrors.set({});
  }

  /** Erreur de la demande : le visiteur est ramené là où il peut corriger, avec un message. */
  private onSendError(error: unknown): void {
    if (error instanceof TimeoutError) {
      this.reviewMessage.set(uncertainSendText(this.hotel()?.phone.display ?? null));
      return;
    }
    const apiError = toApiError(error);
    switch (apiError.code) {
      case 'NOT_ENOUGH_ROOMS':
      case 'ACCOMMODATION_NOT_FOUND':
        this.onQuoteError(apiError);
        this.moveTo('stay');
        return;
      case 'VALIDATION_FAILED':
        this.onRequestFieldErrors(apiError);
        return;
      case 'TOO_MANY_REQUESTS':
        this.reviewMessage.set(apiErrorMessage(apiError));
        return;
    }
    if (apiError.status === 0) {
      // Réseau coupé : la demande a pu arriver (pas de clé d'idempotence, choix validé).
      this.reviewMessage.set(uncertainSendText(this.hotel()?.phone.display ?? null));
    } else if (apiError.status >= 500) {
      const phone = this.hotel()?.phone.display;
      this.reviewMessage.set(
        phone
          ? $localize`:@@booking.error.sendUnavailable:Votre demande n'a pas pu être envoyée : le service est momentanément indisponible. Réessayez dans quelques instants, ou appelez l'hôtel au ${phone}:phone:.`
          : $localize`:@@booking.error.sendUnavailableNoPhone:Votre demande n'a pas pu être envoyée : le service est momentanément indisponible. Réessayez dans quelques instants.`,
      );
    } else {
      this.reviewMessage.set(apiErrorMessage(apiError));
    }
  }

  /** 400 VALIDATION_FAILED de la demande : coordonnées à corriger, ou séjour à revoir. */
  private onRequestFieldErrors(error: ApiError): void {
    const fields = error.fieldErrors;
    const guest = Object.fromEntries(
      Object.entries(fields).filter(([field]) => isGuestField(field)),
    ) as Partial<Record<GuestField, string>>;
    const first = firstField(guest);
    if (first) {
      this.fieldErrors.set(guest);
      this.detailsMessage.set(
        `${guestFieldLabel(first)} : ${fieldErrorMessage(guest[first] ?? '')}`,
      );
      this.moveTo('details');
      return;
    }
    const stayFields = Object.keys(fields).filter((field) => field !== 'website');
    if (stayFields.length) {
      this.onQuoteFieldErrors(error);
      this.moveTo('stay');
      return;
    }
    this.reviewMessage.set(apiErrorMessage(error));
  }

  /** Changement d'étape décidé par le store (erreur de l'envoi) : nouvelle entrée d'historique. */
  private moveTo(step: BookingStep): void {
    if (step !== this.step()) {
      this.pushNextUrl = true;
      this.step.set(step);
    }
  }

  // ── Adresse

  /** Relit l'adresse quand elle change sans le store (retour arrière, panneau sur cette page). */
  private watchUrl(): void {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      if (paramMapKey(params) === this.lastWrittenKey) {
        return;
      }
      if (untracked(this.ready)) {
        this.applyUrl(params, true);
      }
    });
  }

  /** Recherche et étape lues dans l'adresse (`external` : changement venu du navigateur). */
  private applyUrl(params: ParamMap, external: boolean): void {
    const read = readerOf(params);
    if (hasSearchParams(read) || external) {
      const search = parseSearch(read, this.today);
      const before = untracked(this.search);
      if (!sameSearch(search, before)) {
        if (search.accommodation !== before.accommodation) {
          this.extras.set([]);
          this.extraDays.set({});
        }
        this.search.set(search);
        this.page.set(1);
      }
    }
    const step = parseStep(read);
    if (external && step !== 'done' && untracked(this.done)) {
      // Retour arrière depuis Merci, ou nouvelle recherche : la demande envoyée est oubliée, les
      // coordonnées aussi (un second envoi demande de les saisir de nouveau).
      this.forgetDone();
    }
    this.step.set(this.allowedStep(step));
    this.page.set(this.initialPage());
    if (external) {
      this.stayMessage.set('');
    }
  }

  /** Écrit l'état dans l'adresse : nouvelle entrée pour une étape, sinon remplacement. */
  private writeUrl(): void {
    const params = bookingParams(this.search(), this.step());
    const key = paramsKey(params);
    const current = this.route.snapshot.queryParamMap;
    if (key === paramMapKey(current)) {
      this.lastWrittenKey = key;
      return;
    }
    const push = this.pushNextUrl;
    this.pushNextUrl = false;
    this.lastWrittenKey = key;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: params,
      replaceUrl: !push,
    });
  }

  // ── sessionStorage

  private save(): void {
    const done = this.done();
    const saved: SavedBooking = {
      search: this.search(),
      extras: this.extras(),
      extraDays: this.extraDays(),
      sort: this.sort(),
      reached: this.reached(),
      ...(done ? { done } : {}),
    };
    this.storage.setSession(STORAGE_KEYS.booking, JSON.stringify(saved));
  }

  private readSaved(): SavedBooking | null {
    const raw = this.storage.getSession(STORAGE_KEYS.booking);
    if (!raw) {
      return null;
    }
    try {
      const value = JSON.parse(raw) as Partial<SavedBooking>;
      if (!value || typeof value !== 'object' || !value.search) {
        return null;
      }
      return {
        search: value.search,
        extras: Array.isArray(value.extras)
          ? value.extras.filter((code): code is string => typeof code === 'string')
          : [],
        extraDays: readExtraDays(value.extraDays),
        sort: BOOKING_SORTS.includes(value.sort as BookingSort)
          ? (value.sort as BookingSort)
          : 'reco',
        reached: BOOKING_STEPS.includes(value.reached as BookingStep)
          ? (value.reached as BookingStep)
          : 'stay',
        ...(isDoneBooking(value.done) ? { done: value.done } : {}),
      };
    } catch {
      return null;
    }
  }

  /** Recherche gardée, repassée par les mêmes contrôles que l'adresse (dates passées entre-temps…). */
  private cleanSaved(search: BookingSearch): BookingSearch {
    const params = bookingParams({ ...DEFAULT_SEARCH, ...search });
    return parseSearch((name) => params[name] ?? null, this.today);
  }

  // ── Étapes

  /** L'étape demandée si elle est permise, sinon la plus avancée permise avant elle. */
  private allowedStep(step: BookingStep): BookingStep {
    if (step === 'done' && untracked(this.done)) {
      // Merci : la demande est partie, les coordonnées ont été oubliées.
      return 'done';
    }
    let allowed: BookingStep = 'stay';
    for (const candidate of BOOKING_STEPS) {
      if (stepIndex(candidate) > stepIndex(step)) {
        break;
      }
      if (candidate !== 'stay' && !this.canEnter(candidate)) {
        break;
      }
      allowed = candidate;
    }
    return allowed;
  }

  private canEnter(step: BookingStep): boolean {
    return untracked(() => {
      switch (step) {
        case 'done':
          return !!this.done();
        case 'review':
          // Vérification : séjour complet, coordonnées correctes, conditions acceptées.
          return (
            this.stayComplete() &&
            !firstField(detailsProblems(this.details())) &&
            this.termsAccepted()
          );
        default:
          // Coordonnées : séjour complet (dates, hébergement qui convient).
          return this.stayComplete();
      }
    });
  }

  private stayComplete(): boolean {
    return this.hasDates() && !!this.selected();
  }

  private raiseReached(step: BookingStep): void {
    if (stepIndex(step) > stepIndex(untracked(this.reached))) {
      this.reached.set(step);
    }
  }

  private initialPage(): number {
    const slug = untracked(this.search).accommodation;
    return slug ? pageOf(untracked(this.list).visible, slug) : 1;
  }

  private updateSearch(change: Partial<BookingSearch>): void {
    this.search.update((search) => ({ ...search, ...change }));
    this.page.set(1);
    this.stayMessage.set('');
  }

  // ── Disponibilités et devis

  private fetchAvailability(): void {
    const query = computed(() => {
      const { checkIn, checkOut, rooms } = this.search();
      if (!this.ready() || !this.hasDates() || this.finished()) {
        return null;
      }
      return { checkIn, checkOut, roomCount: rooms, retry: this.availabilityRetry() };
    });
    toObservable(query)
      .pipe(
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        switchMap((stay): Observable<AvailabilityState> => {
          if (!stay) {
            return of(IDLE_AVAILABILITY);
          }
          const base = {
            checkIn: stay.checkIn,
            checkOut: stay.checkOut,
            roomCount: stay.roomCount,
          };
          return this.availabilityApi.checkStay(base).pipe(
            map((list): AvailabilityState => ({
              ...base,
              status: 'ready',
              map: new Map(list.map((entry) => [entry.slug, entry])),
            })),
            catchError(() => of<AvailabilityState>({ ...base, status: 'error', map: null })),
            // Pendant le chargement, les chambres libres des mêmes dates restent valables.
            startWith<AvailabilityState>({
              ...untracked(this.availabilityState),
              ...(this.sameDates(stay) ? {} : { map: null }),
              status: 'loading',
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((state) => this.availabilityState.set(state));
  }

  private sameDates(stay: { checkIn: string; checkOut: string }): boolean {
    const state = untracked(this.availabilityState);
    return state.checkIn === stay.checkIn && state.checkOut === stay.checkOut;
  }

  private fetchQuote(): void {
    toObservable(computed(() => (this.ready() ? this.stayToQuote() : null)))
      .pipe(
        map((stay) => ({ stay, key: stay ? JSON.stringify(stay) : '' })),
        distinctUntilChanged((a, b) => a.key === b.key),
        switchMap(({ stay, key }): Observable<QuoteState> => {
          if (!stay) {
            return of<QuoteState>({ status: 'idle', key, quote: null, error: null });
          }
          const cached = this.quoteCache.get(key);
          if (cached && Date.now() - cached.at < QUOTE_CACHE_MS) {
            return of<QuoteState>({ status: 'ready', key, quote: cached.quote, error: null });
          }
          // Attente annulée par tout nouveau séjour (switchMap) : un seul devis après le dernier choix.
          return timer(QUOTE_DEBOUNCE_MS).pipe(
            switchMap(() => this.reservationApi.quote(stay)),
            map((quote): QuoteState => {
              this.quoteCache.set(key, { at: Date.now(), quote });
              return { status: 'ready', key, quote, error: null };
            }),
            catchError((error: unknown) =>
              of<QuoteState>({ status: 'error', key, quote: null, error: toApiError(error) }),
            ),
            startWith<QuoteState>({ status: 'loading', key, quote: null, error: null }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((state) => {
        this.quoteState.set(state);
        if (state.status === 'error' && state.error) {
          this.onQuoteError(state.error);
        }
      });
  }

  /** Erreur du devis : la correction possible, et un message pour le visiteur. */
  private onQuoteError(error: ApiError): void {
    switch (error.code) {
      case 'NOT_ENOUGH_ROOMS':
        // Les disponibilités ont changé : la liste est rechargée (l'hébergement peut disparaître).
        this.stayMessage.set(apiErrorMessage(error));
        this.retryAvailability();
        return;
      case 'ACCOMMODATION_NOT_FOUND': {
        // Masqué entre-temps : il disparaît de la page, comme partout sur le site.
        const slug = this.search().accommodation;
        this.accommodations.update((list) => list.filter((item) => item.slug !== slug));
        this.updateSearch({ accommodation: '' });
        this.stayMessage.set(apiErrorMessage(error));
        return;
      }
      case 'VALIDATION_FAILED':
        this.onQuoteFieldErrors(error);
        return;
      default:
        this.stayMessage.set(
          $localize`:@@booking.error.quoteUnavailable:L'estimation n'a pas pu être calculée pour le moment. Vous pourrez tout de même envoyer votre demande.`,
        );
    }
  }

  private onQuoteFieldErrors(error: ApiError): void {
    const fields = error.fieldErrors;
    const goneExtras = Object.keys(fields)
      .map((field) => /^extras\.(\d+)$/.exec(field))
      .filter((match): match is RegExpExecArray => !!match)
      .map((match) => this.selectedExtras()[Number(match[1])]?.code)
      .filter((code): code is string => !!code);
    if (goneExtras.length) {
      // Service retiré entre-temps : il disparaît de la liste et du choix.
      this.extrasCatalog.update((list) => list.filter((item) => !goneExtras.includes(item.code)));
      this.extras.update((codes) => codes.filter((code) => !goneExtras.includes(code)));
      this.forgetDays(goneExtras);
      this.stayMessage.set(fieldErrorMessage('UNKNOWN_EXTRA'));
      return;
    }
    if (fields['checkIn'] || fields['checkOut']) {
      // Date devenue passée (minuit à Dakar) ou séjour refusé : les dates sont à choisir de nouveau.
      this.updateSearch({ checkIn: '', checkOut: '' });
    }
    const first = Object.values(fields)[0];
    this.stayMessage.set(first ? fieldErrorMessage(first) : apiErrorMessage(error));
  }

  /**
   * L'hébergement choisi qui ne convient plus (capacité, chambres libres connues) est retiré, et le
   * visiteur prévenu. Un hébergement inconnu ou masqué (adresse) est ignoré de même.
   */
  private keepSelectionValid(): void {
    effect(() => {
      const slug = this.search().accommodation;
      if (!slug || !this.ready() || this.finished()) {
        return;
      }
      const known = this.accommodations().find((item) => item.slug === slug);
      const datesPending =
        this.hasDates() && !this.availabilityForFilter() && !this.availabilityFailed();
      if (known && (this.selected() || datesPending)) {
        return;
      }
      untracked(() => {
        this.search.update((search) => ({ ...search, accommodation: '' }));
        const name = known?.name[this.lang];
        this.stayMessage.set(
          name
            ? $localize`:@@booking.error.noLongerFits:${name}:name: ne convient plus à votre recherche : choisissez un autre hébergement.`
            : $localize`:@@booking.error.unknownRoom:L'hébergement demandé n'est plus proposé. Voici les autres.`,
        );
      });
    });
    // Séjour devenu incomplet après l'étape Séjour (hébergement retiré, dates effacées) : on y revient.
    effect(() => {
      if (
        this.ready() &&
        this.step() !== 'stay' &&
        !this.finished() &&
        !(this.hasDates() && this.selected())
      ) {
        untracked(() => this.step.set('stay'));
      }
    });
  }

  private computeEstimate(): Estimate | null {
    const accommodation = this.selected();
    if (!accommodation) {
      return null;
    }
    const done = this.done();
    if (this.finished() && done) {
      // Merci : le montant renvoyé par la demande.
      const amount = done.result.amount;
      return {
        text: amount === null ? onQuoteText() : money(amount, this.lang),
        amount,
        pending: false,
        quote: done.result,
      };
    }
    const rooms = this.search().rooms;
    if (!this.hasDates()) {
      const from = startingPriceText(accommodation, this.lang);
      const text = rooms > 1 ? `${rooms} × ${from}` : from;
      // Comme le template : les services chiffrés s'ajoutent au prix de départ (sans dates, pas de
      // devis : le site n'en calcule pas le montant).
      const pricedExtras = this.selectedExtras().some(
        (extra) => !extra.onRequest && extra.price !== null,
      );
      return {
        text: pricedExtras ? withServicesText(text) : text,
        amount: null,
        pending: false,
        quote: null,
      };
    }
    const quote = this.quote();
    if (quote) {
      return {
        text: quote.amount === null ? onQuoteText() : money(quote.amount, this.lang),
        amount: quote.amount,
        pending: false,
        quote,
      };
    }
    if (this.quoteFailed()) {
      return { text: '–', amount: null, pending: false, quote: null };
    }
    const entry = this.availabilityForPrices()?.get(accommodation.slug);
    if (entry && !this.extras().length) {
      return {
        text:
          entry.accommodationAmount === null
            ? onQuoteText()
            : money(entry.accommodationAmount, this.lang),
        amount: entry.accommodationAmount,
        pending: false,
        quote: null,
      };
    }
    return { text: '…', amount: null, pending: true, quote: null };
  }
}

/** Libellé d'un champ, pour les messages d'erreur de l'API (« Téléphone : … »). */
export function guestFieldLabel(field: GuestField): string {
  switch (field) {
    case 'firstName':
      return $localize`:@@booking.field.firstName:Prénom`;
    case 'lastName':
      return $localize`:@@booking.field.lastName:Nom`;
    case 'email':
      return $localize`:@@booking.field.email:E-mail`;
    case 'phone':
      return $localize`:@@booking.field.phone:Téléphone`;
    case 'country':
      return $localize`:@@booking.field.country:Pays de résidence`;
    case 'arrivalTime':
      return $localize`:@@booking.field.arrivalTime:Heure d'arrivée estimée`;
    case 'message':
      return $localize`:@@booking.field.message:Demandes particulières`;
  }
}

/**
 * Message des coordonnées : celui du template s'il manque un champ, sinon le texte de l'erreur de
 * forme (e-mail, téléphone), comme l'API le dirait.
 */
function detailsMessage(problems: Partial<Record<GuestField, DetailsProblem>>): string {
  if (Object.values(problems).includes('REQUIRED')) {
    return $localize`:@@booking.error.fill:Merci de compléter les champs indiqués.`;
  }
  const first = firstField(problems);
  return first ? fieldErrorMessage(problems[first] ?? '') : '';
}

/** Coupure réseau ou délai dépassé pendant l'envoi (choix validé : pas de clé d'idempotence). */
function uncertainSendText(phone: string | null): string {
  return phone
    ? $localize`:@@booking.error.sendUncertain:La connexion a été interrompue pendant l'envoi : votre demande est peut-être partie. Avant de l'envoyer de nouveau, vérifiez si vous avez reçu un e-mail de notre part, ou appelez l'hôtel au ${phone}:phone:.`
    : $localize`:@@booking.error.sendUncertainNoPhone:La connexion a été interrompue pendant l'envoi : votre demande est peut-être partie. Avant de l'envoyer de nouveau, vérifiez si vous avez reçu un e-mail de notre part.`;
}

/** Jours relus de sessionStorage : seulement des entiers d'au moins 1 (bornés ensuite aux nuits). */
function readExtraDays(value: unknown): ExtraDays {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, number] => Number.isInteger(entry[1]) && entry[1] >= 1,
    ),
  );
}

function isDoneBooking(value: unknown): value is DoneBooking {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const done = value as Partial<DoneBooking>;
  return (
    typeof done.firstName === 'string' &&
    !!done.result &&
    typeof done.result === 'object' &&
    typeof done.result.accommodation === 'string'
  );
}
