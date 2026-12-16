import { HttpErrorResponse } from '@angular/common/http';
import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, ParamMap, Router, convertToParamMap } from '@angular/router';
import { BehaviorSubject, Observable, Subject, of, throwError } from 'rxjs';
import { StayAvailability } from '../../core/data/availability/availability.model';
import { AvailabilityService } from '../../core/data/availability/availability.service';
import { Extra } from '../../core/data/extra/extra.model';
import {
  ReservationRequest,
  ReservationResult,
  StayQuote,
} from '../../core/data/reservation/reservation.model';
import { ReservationService } from '../../core/data/reservation/reservation.service';
import { CURRENT_LANG } from '../../core/i18n/current-lang';
import { STORAGE_KEYS } from '../../core/platform/storage-keys';
import { testRoom, testStudio } from '../../testing/accommodations';
import { testAvailability, testQuote } from '../../testing/stays';
import { EMPTY_DETAILS } from './booking-details';
import { BookingStore, QUOTE_DEBOUNCE_MS, REQUEST_TIMEOUT_MS } from './booking.store';

const STANDARD = testRoom({ slug: 'standard', name: { fr: 'Standard', en: 'Standard' } });
const DELUXE = testRoom({ slug: 'deluxe', maxChildren: 1 });
const ELLA = testStudio({ slug: 'ella' });
const ACCOMMODATIONS = [STANDARD, DELUXE, ELLA];

const extra = (code: string): Extra => ({
  code,
  name: { fr: code, en: code },
  description: { fr: '', en: '' },
  price: 35_000,
  billing: 'FLAT',
  onRequest: false,
});
const EXTRAS = [extra('trf-in'), extra('lit-sup')];

/** Séjour d'exemple (aujourd'hui : 1er mars 2030 à Dakar). */
const STAY = { in: '2030-03-12', out: '2030-03-15' };
const NOW = new Date('2030-03-01T12:00:00Z');

/** Réponse d'une demande (201). */
const RESULT: ReservationResult = {
  ...testQuote({ accommodation: 'standard', amount: 435_000 }),
  reference: 'RY-0042',
  status: 'PENDING',
};

/** Coordonnées valides (données inventées). */
const GUEST = {
  firstName: ' Awa ',
  lastName: 'Test',
  email: 'awa.test@example.com',
  phone: '+221 70 000 00 00',
} as const;

/** Adresse de la page, que `router.navigate` remplace comme le vrai routeur. */
class FakeRoute {
  readonly params = new BehaviorSubject<ParamMap>(convertToParamMap({}));
  readonly queryParamMap = this.params.asObservable();
  get snapshot() {
    return { queryParamMap: this.params.value };
  }
}

const httpError = (status: number, body: Record<string, unknown>) =>
  new HttpErrorResponse({ status, error: body });

describe('BookingStore', () => {
  let route: FakeRoute;
  let navigations: { params: Record<string, string>; replaceUrl: boolean }[];
  let availability: ReturnType<typeof vi.fn<(stay: unknown) => Observable<StayAvailability[]>>>;
  let quote: ReturnType<typeof vi.fn<(stay: unknown) => Observable<StayQuote>>>;
  let request: ReturnType<
    typeof vi.fn<(reservation: ReservationRequest) => Observable<ReservationResult>>
  >;

  function setup(params: Record<string, string> = {}, saved?: unknown): BookingStore {
    if (saved) {
      sessionStorage.setItem(STORAGE_KEYS.booking, JSON.stringify(saved));
    }
    route.params.next(convertToParamMap(params));
    TestBed.configureTestingModule({
      providers: [
        BookingStore,
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: CURRENT_LANG, useValue: 'fr' },
        { provide: ActivatedRoute, useValue: route },
        {
          provide: Router,
          useValue: {
            navigate: (
              _: unknown,
              extras: { queryParams: Record<string, string>; replaceUrl: boolean },
            ) => {
              navigations.push({ params: extras.queryParams, replaceUrl: extras.replaceUrl });
              route.params.next(convertToParamMap(extras.queryParams));
              return Promise.resolve(true);
            },
          },
        },
        { provide: AvailabilityService, useValue: { checkStay: availability } },
        { provide: ReservationService, useValue: { quote, request } },
      ],
    });
    const store = TestBed.inject(BookingStore);
    store.init(ACCOMMODATIONS, EXTRAS);
    return store;
  }

  /** Hydratation terminée, puis effets et minuteries. */
  async function start(store: BookingStore): Promise<void> {
    store.start();
    await settle();
  }

  async function settle(ms = 0): Promise<void> {
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(ms);
    TestBed.tick();
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    sessionStorage.clear();
    route = new FakeRoute();
    navigations = [];
    availability = vi.fn(() =>
      of(
        ACCOMMODATIONS.map((item) => testAvailability(item.slug, { accommodationAmount: 400_000 })),
      ),
    );
    quote = vi.fn(() => of(testQuote({ amount: 435_000 })));
    request = vi.fn(() => of(RESULT));
  });

  afterEach(() => {
    vi.useRealTimers();
    sessionStorage.clear();
  });

  describe('adresse et sessionStorage', () => {
    it('reads the search and the step from the address, and only allows a complete stay', () => {
      const store = setup({ in: STAY.in, out: STAY.out, ad: '1', room: 'deluxe', step: 'details' });
      expect(store.search()).toMatchObject({
        checkIn: STAY.in,
        adults: 1,
        accommodation: 'deluxe',
      });
      expect(store.step()).toBe('details');
      TestBed.resetTestingModule();
      route = new FakeRoute();
      expect(setup({ room: 'deluxe', step: 'details' }).step()).toBe('stay');
    });

    it('opens the review only with valid details (never from the address alone)', () => {
      const store = setup({ in: STAY.in, out: STAY.out, room: 'deluxe', step: 'review' });
      expect(store.step()).toBe('details');
    });

    it('restores the saved search on a bare address, and writes it back to the address', async () => {
      const store = setup(
        {},
        {
          search: {
            checkIn: STAY.in,
            checkOut: STAY.out,
            rooms: 2,
            adults: 2,
            children: 0,
            category: null,
            accommodation: 'standard',
          },
          extras: ['trf-in'],
          sort: 'm2',
          reached: 'details',
        },
      );
      await start(store);
      expect(store.search()).toMatchObject({
        checkIn: STAY.in,
        rooms: 2,
        accommodation: 'standard',
      });
      expect(store.extras()).toEqual(['trf-in']);
      expect(store.sort()).toBe('m2');
      expect(store.reached()).toBe('details');
      expect(navigations.at(-1)).toEqual({
        params: { in: STAY.in, out: STAY.out, qty: '2', room: 'standard' },
        replaceUrl: true,
      });
    });

    it('lets the address win over the saved search, and keeps the extras of the same stay only', async () => {
      const saved = {
        search: {
          checkIn: '',
          checkOut: '',
          rooms: 1,
          adults: 2,
          children: 0,
          category: null,
          accommodation: 'standard',
        },
        extras: ['trf-in'],
        sort: 'reco',
        reached: 'stay',
      };
      const store = setup({ room: 'deluxe' }, saved);
      await start(store);
      expect(store.search().accommodation).toBe('deluxe');
      expect(store.extras()).toEqual([]);
    });

    it('cleans a saved search whose dates have passed', async () => {
      const store = setup(
        {},
        {
          search: {
            checkIn: '2030-02-01',
            checkOut: '2030-02-05',
            rooms: 9,
            adults: 2,
            children: 0,
            category: null,
            accommodation: '',
          },
          extras: 'not a list',
          sort: 'nope',
          reached: 'nowhere',
        },
      );
      await start(store);
      expect(store.search()).toMatchObject({ checkIn: '', checkOut: '', rooms: 1 });
      expect(store.extras()).toEqual([]);
      expect(store.sort()).toBe('reco');
      expect(store.reached()).toBe('stay');
    });

    it('replaces the address for a filter, and adds a history entry for a step', async () => {
      const store = setup({ in: STAY.in, out: STAY.out, room: 'standard' });
      await start(store);
      store.setAdults(1);
      await settle();
      expect(navigations.at(-1)).toEqual({
        params: { in: STAY.in, out: STAY.out, ad: '1', room: 'standard' },
        replaceUrl: true,
      });
      expect(store.goTo('details')).toBe(true);
      await settle();
      expect(navigations.at(-1)).toEqual({
        params: { in: STAY.in, out: STAY.out, ad: '1', room: 'standard', step: 'details' },
        replaceUrl: false,
      });
      expect(store.reached()).toBe('details');
      expect(JSON.parse(sessionStorage.getItem(STORAGE_KEYS.booking)!)).toMatchObject({
        reached: 'details',
        search: { adults: 1 },
      });
    });

    it('follows an address changed from outside (back button, booking panel)', async () => {
      const store = setup({ in: STAY.in, out: STAY.out, room: 'standard', step: 'details' });
      await start(store);
      store.toggleExtra('trf-in', true);
      route.params.next(convertToParamMap({ in: STAY.in, out: STAY.out, room: 'standard' }));
      await settle();
      expect(store.step()).toBe('stay');
      expect(store.extras()).toEqual(['trf-in']);
      route.params.next(convertToParamMap({ room: 'ella', cat: 'studio' }));
      await settle();
      expect(store.search()).toMatchObject({
        checkIn: '',
        accommodation: 'ella',
        category: 'STUDIO',
      });
      expect(store.extras()).toEqual([]);
    });

    it('does not call the API before hydration', () => {
      setup({ in: STAY.in, out: STAY.out, room: 'standard' });
      TestBed.tick();
      expect(availability).not.toHaveBeenCalled();
      expect(quote).not.toHaveBeenCalled();
    });
  });

  describe('disponibilités', () => {
    it('asks for the stay with the number of rooms, only with dates', async () => {
      const store = setup({ qty: '2' });
      await start(store);
      expect(availability).not.toHaveBeenCalled();
      store.setDates(STAY.in, STAY.out);
      await settle();
      expect(availability).toHaveBeenCalledWith({
        checkIn: STAY.in,
        checkOut: STAY.out,
        roomCount: 2,
      });
      expect(store.availabilityForPrices()?.get('standard')?.accommodationAmount).toBe(400_000);
    });

    it('reports a failure, then asks again on retry', async () => {
      availability.mockReturnValueOnce(throwError(() => httpError(500, {})));
      const store = setup({ in: STAY.in, out: STAY.out, room: 'standard' });
      await start(store);
      expect(store.availabilityFailed()).toBe(true);
      expect(store.checkStay()).toBe('waiting');
      expect(quote).not.toHaveBeenCalled();
      store.retryAvailability();
      await settle(QUOTE_DEBOUNCE_MS);
      expect(store.availabilityFailed()).toBe(false);
      expect(store.checkStay()).toBe('ok');
    });

    it('drops a chosen accommodation that is no longer free, with a message', async () => {
      availability.mockReturnValue(
        of([
          testAvailability('standard', { available: false, freeRooms: 0 }),
          testAvailability('deluxe'),
          testAvailability('ella'),
        ]),
      );
      const store = setup({ in: STAY.in, out: STAY.out, room: 'standard', step: 'details' });
      await start(store);
      expect(store.search().accommodation).toBe('');
      expect(store.step()).toBe('stay');
      expect(store.stayMessage()).toContain('Standard ne convient plus');
      expect(store.list().unavailable).toBe(1);
    });

    it('ignores an unknown accommodation of the address, with a message', async () => {
      const store = setup({ room: 'inconnu' });
      await start(store);
      expect(store.search().accommodation).toBe('');
      expect(store.stayMessage()).toContain("n'est plus proposé");
    });
  });

  describe('devis', () => {
    it('waits for the last change before asking, and reuses a recent quote', async () => {
      const store = setup({ in: STAY.in, out: STAY.out, room: 'standard' });
      await start(store);
      await settle(QUOTE_DEBOUNCE_MS);
      expect(quote).toHaveBeenCalledTimes(1);
      store.toggleExtra('trf-in', true);
      await settle(100);
      store.toggleExtra('lit-sup', true);
      await settle(QUOTE_DEBOUNCE_MS - 1);
      expect(quote).toHaveBeenCalledTimes(1);
      await settle(1);
      expect(quote).toHaveBeenCalledTimes(2);
      expect(quote).toHaveBeenLastCalledWith({
        accommodation: 'standard',
        checkIn: STAY.in,
        checkOut: STAY.out,
        roomCount: 1,
        adults: 2,
        children: 0,
        extras: ['trf-in', 'lit-sup'],
      });
      store.toggleExtra('trf-in', false);
      store.toggleExtra('lit-sup', false);
      await settle(QUOTE_DEBOUNCE_MS);
      expect(quote).toHaveBeenCalledTimes(2);
      expect(store.estimate()?.text).toBe('435 000 FCFA');
    });

    it('shows the list amount while waiting without extras, and keeps the previous text with extras', async () => {
      const pending = new Subject<StayQuote>();
      quote.mockReturnValue(pending);
      const store = setup({ in: STAY.in, out: STAY.out, room: 'standard' });
      await start(store);
      expect(store.estimate()).toMatchObject({
        text: '400 000 FCFA',
        amount: 400_000,
        pending: false,
      });
      store.toggleExtra('trf-in', true);
      await settle();
      expect(store.estimate()).toMatchObject({ text: '400 000 FCFA', pending: true });
      await settle(QUOTE_DEBOUNCE_MS);
      pending.next(testQuote({ amount: null }));
      await settle();
      expect(store.estimate()).toMatchObject({ text: 'Sur devis', amount: null, pending: false });
    });

    it('gives the starting price without dates (times the rooms)', async () => {
      const store = setup({ qty: '2', room: 'standard' });
      await start(store);
      expect(store.estimate()?.text).toMatch(/^2 × dès 132\s500\sFCFA$/);
      expect(quote).not.toHaveBeenCalled();
    });

    it('adds « + services » without dates once a priced extra is chosen', async () => {
      const store = setup({ room: 'standard' });
      await start(store);
      store.toggleExtra('trf-in', true);
      expect(store.estimate()?.text).toMatch(/^dès 132\s500\sFCFA \+ services$/);
      store.toggleExtra('trf-in', false);
      expect(store.estimate()?.text).toMatch(/^dès 132\s500\sFCFA$/);
      expect(quote).not.toHaveBeenCalled();
    });

    it('hides a studio without dates when more than one room is asked', async () => {
      const store = setup({ qty: '2' });
      await start(store);
      expect(store.list().eligible.map((item) => item.slug)).toEqual(['standard', 'deluxe']);
      expect(store.list().unavailable).toBe(1);
    });

    it('reloads the availability when the rooms are gone (409)', async () => {
      quote.mockReturnValue(
        throwError(() => httpError(409, { code: 'NOT_ENOUGH_ROOMS', conflicts: [] })),
      );
      const store = setup({ in: STAY.in, out: STAY.out, room: 'standard' });
      await start(store);
      await settle(QUOTE_DEBOUNCE_MS);
      expect(store.stayMessage()).toContain('plus assez de chambres');
      expect(availability).toHaveBeenCalledTimes(2);
    });

    it('removes an accommodation hidden in the meantime (404)', async () => {
      quote.mockReturnValue(throwError(() => httpError(404, { code: 'ACCOMMODATION_NOT_FOUND' })));
      const store = setup({ in: STAY.in, out: STAY.out, room: 'standard' });
      await start(store);
      await settle(QUOTE_DEBOUNCE_MS);
      expect(store.accommodations().map((item) => item.slug)).toEqual(['deluxe', 'ella']);
      expect(store.search().accommodation).toBe('');
      expect(store.stayMessage()).toContain("n'est plus proposé");
    });

    it('removes an extra withdrawn in the meantime (400 on extras.N)', async () => {
      quote
        .mockReturnValueOnce(of(testQuote()))
        .mockReturnValueOnce(
          throwError(() =>
            httpError(400, { code: 'VALIDATION_FAILED', errors: { 'extras.1': 'UNKNOWN_EXTRA' } }),
          ),
        );
      const store = setup({ in: STAY.in, out: STAY.out, room: 'standard' });
      await start(store);
      await settle(QUOTE_DEBOUNCE_MS);
      store.toggleExtra('trf-in', true);
      store.toggleExtra('lit-sup', true);
      await settle(QUOTE_DEBOUNCE_MS);
      expect(store.extras()).toEqual(['trf-in']);
      expect(store.extrasCatalog().map((item) => item.code)).toEqual(['trf-in']);
      expect(store.stayMessage()).toBe("Ce service n'est plus proposé.");
    });

    it('clears dates refused by the API (400 on checkIn)', async () => {
      quote.mockReturnValue(
        throwError(() =>
          httpError(400, { code: 'VALIDATION_FAILED', errors: { checkIn: 'DATE_IN_PAST' } }),
        ),
      );
      const store = setup({ in: STAY.in, out: STAY.out, room: 'standard' });
      await start(store);
      await settle(QUOTE_DEBOUNCE_MS);
      expect(store.search()).toMatchObject({ checkIn: '', checkOut: '' });
      expect(store.stayMessage()).not.toBe('');
    });

    it('says the estimate is unavailable for any other failure (429, network)', async () => {
      quote.mockReturnValue(throwError(() => httpError(429, { code: 'TOO_MANY_REQUESTS' })));
      const store = setup({ in: STAY.in, out: STAY.out, room: 'standard' });
      await start(store);
      await settle(QUOTE_DEBOUNCE_MS);
      expect(store.stayMessage()).toContain("L'estimation n'a pas pu être calculée");
      expect(store.estimate()?.text).toBe('–');
      expect(store.checkStay()).toBe('ok');
    });
  });

  describe('services facturés par jour', () => {
    /** Un service par jour au code quelconque : rien n'est lié à un code écrit en dur. */
    const NAVETTE: Extra = { ...extra('navette'), price: 20_000, billing: 'PER_DAY' };

    async function withPerDay(params: Record<string, string> = {}, saved?: unknown) {
      const store = setup({ in: STAY.in, out: STAY.out, room: 'standard', ...params }, saved);
      store.extrasCatalog.set([...EXTRAS, NAVETTE]);
      await start(store);
      await settle(QUOTE_DEBOUNCE_MS);
      return store;
    }

    const days = (store: BookingStore) =>
      store.chosenExtras().find((item) => item.extra.code === 'navette')?.days;

    it('prefills the days with the nights, and asks a quote with { code, days }', async () => {
      const store = await withPerDay();
      store.toggleExtra('navette', true);
      store.toggleExtra('trf-in', true);
      expect(days(store)).toBe(3);
      await settle(QUOTE_DEBOUNCE_MS);
      expect(quote).toHaveBeenLastCalledWith(
        expect.objectContaining({ extras: ['trf-in', { code: 'navette', days: 3 }] }),
      );

      store.setExtraDays('navette', 2);
      expect(days(store)).toBe(2);
      await settle(QUOTE_DEBOUNCE_MS);
      expect(quote).toHaveBeenLastCalledWith(
        expect.objectContaining({ extras: ['trf-in', { code: 'navette', days: 2 }] }),
      );
    });

    it('keeps the days from 1 to the nights, and only for a checked per-day service', async () => {
      const store = await withPerDay();
      store.toggleExtra('navette', true);
      for (const wrong of [0, 4, 1.5, Number.NaN]) {
        store.setExtraDays('navette', wrong);
        expect(days(store)).toBe(3);
      }
      store.toggleExtra('trf-in', true);
      store.setExtraDays('trf-in', 2);
      store.setExtraDays('lit-sup', 2);
      expect(store.extraDays()).toEqual({});
      expect(store.chosenExtras().find((item) => item.extra.code === 'trf-in')?.days).toBeNull();
    });

    it('brings the days down to shorter dates, and drops them without dates', async () => {
      const store = await withPerDay();
      store.toggleExtra('navette', true);
      store.setExtraDays('navette', 2);
      store.setDates(STAY.in, '2030-03-13');
      expect(days(store)).toBe(1);
      store.setDates(STAY.in, '2030-03-17');
      expect(days(store)).toBe(2);
      store.setDates('', '');
      expect(days(store)).toBeNull();
    });

    it('forgets the days when the service is unchecked (checked again: the nights)', async () => {
      const store = await withPerDay();
      store.toggleExtra('navette', true);
      store.setExtraDays('navette', 1);
      store.toggleExtra('navette', false);
      expect(store.extraDays()).toEqual({});
      store.toggleExtra('navette', true);
      expect(days(store)).toBe(3);
    });

    it('sends the days with the request', async () => {
      const store = await withPerDay();
      store.toggleExtra('navette', true);
      store.setExtraDays('navette', 2);
      store.goTo('details');
      for (const [field, value] of Object.entries(GUEST)) {
        store.setDetail(field as keyof typeof GUEST, value);
      }
      store.setTermsAccepted(true);
      expect(store.goTo('review')).toBe(true);
      store.send();
      expect(request).toHaveBeenCalledWith(
        expect.objectContaining({ extras: [{ code: 'navette', days: 2 }] }),
      );
    });

    it('keeps the days in sessionStorage, and ignores what is not a whole number of days', async () => {
      const store = await withPerDay();
      store.toggleExtra('navette', true);
      store.setExtraDays('navette', 2);
      await settle();
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEYS.booking) ?? '{}');
      expect(saved.extraDays).toEqual({ navette: 2 });

      TestBed.resetTestingModule();
      route = new FakeRoute();
      const restored = await withPerDay(
        {},
        { ...saved, extraDays: { navette: 2, zero: 0, text: '2', half: 1.5, list: [] } },
      );
      expect(restored.extraDays()).toEqual({ navette: 2 });
      expect(days(restored)).toBe(2);
    });
  });

  describe('étape Séjour', () => {
    it('tells what is missing before going on', async () => {
      const store = setup();
      await start(store);
      expect(store.checkStay()).toBe('dates');
      expect(store.goTo('details')).toBe(false);
      store.setDates(STAY.in, STAY.out);
      await settle();
      expect(store.checkStay()).toBe('accommodation');
      store.toggleAccommodation('deluxe');
      expect(store.checkStay()).toBe('ok');
      expect(store.stayMessage()).toBe('');
      store.toggleAccommodation('deluxe');
      expect(store.search().accommodation).toBe('');
    });

    it('falls back to the recommended order for a price sort without dates', async () => {
      const store = setup();
      await start(store);
      store.setSort('desc');
      expect(store.effectiveSort()).toBe('reco');
      store.setDates(STAY.in, STAY.out);
      await settle();
      expect(store.effectiveSort()).toBe('desc');
    });

    it('offers the fixes of an empty list, and resets everything', async () => {
      const store = setup({ ad: '4', ch: '3', cat: 'studio' });
      await start(store);
      expect(store.list().empty).toBe('capacity');
      store.backToTwoAdults();
      expect(store.search()).toMatchObject({ adults: 2, children: 1 });
      store.toggleExtra('trf-in', true);
      store.setSort('m2');
      store.reset();
      expect(store.search()).toMatchObject({ adults: 2, children: 0, category: null, checkIn: '' });
      expect(store.extras()).toEqual([]);
      expect(store.sort()).toBe('reco');
    });

    it('opens the page of the chosen accommodation', async () => {
      const store = setup({ room: 'ella' });
      await start(store);
      expect(store.page()).toBe(1);
      const many = Array.from({ length: 6 }, (_, index) => testRoom({ slug: `room-${index}` }));
      TestBed.resetTestingModule();
      route = new FakeRoute();
      const other = setup({ room: 'ella' });
      other.init([...many, ELLA], EXTRAS);
      await start(other);
      expect(other.page()).toBe(2);
    });
  });

  describe('coordonnées, vérification et envoi', () => {
    /** Séjour complet, coordonnées saisies, conditions acceptées, étape Vérification. */
    async function atReview(): Promise<BookingStore> {
      const store = setup({ in: STAY.in, out: STAY.out, room: 'standard' });
      await start(store);
      store.toggleExtra('trf-in', true);
      store.goTo('details');
      for (const [field, value] of Object.entries(GUEST)) {
        store.setDetail(field as keyof typeof GUEST, value);
      }
      store.setDetail('arrivalTime', '15 h – 18 h');
      store.setTermsAccepted(true);
      expect(store.checkDetails()).toBe('ok');
      expect(store.goTo('review')).toBe(true);
      await settle(QUOTE_DEBOUNCE_MS);
      return store;
    }

    it('checks the details like the template, then the terms', async () => {
      const store = setup({ in: STAY.in, out: STAY.out, room: 'standard', step: 'details' });
      await start(store);
      expect(store.checkDetails()).toBe('firstName');
      expect(store.detailsMessage()).toBe('Merci de compléter les champs indiqués.');
      expect(Object.keys(store.fieldErrors())).toEqual(['firstName', 'lastName', 'email', 'phone']);
      expect(store.goTo('review')).toBe(false);

      for (const [field, value] of Object.entries(GUEST)) {
        store.setDetail(field as keyof typeof GUEST, value);
      }
      // Saisir un champ efface son erreur ; le contrôle suivant la repose s'il le faut.
      expect(store.fieldErrors()).toEqual({});
      store.setDetail('email', 'awa@example');
      expect(store.checkDetails()).toBe('email');
      expect(store.fieldErrors()).toEqual({ email: 'INVALID_EMAIL' });
      expect(store.detailsMessage()).toBe('Adresse e-mail invalide.');

      store.setDetail('email', GUEST.email);
      expect(store.fieldErrors()).toEqual({});
      expect(store.checkDetails()).toBe('terms');
      expect(store.detailsMessage()).toBe("Merci d'accepter les conditions générales.");
      store.setTermsAccepted(true);
      expect(store.checkDetails()).toBe('ok');
      expect(store.detailsMessage()).toBe('');
    });

    it('sends the request as the API expects it (trimmed, nulls, French arrival time)', async () => {
      const store = await atReview();
      store.send();
      expect(request).toHaveBeenCalledWith({
        accommodation: 'standard',
        checkIn: STAY.in,
        checkOut: STAY.out,
        roomCount: 1,
        adults: 2,
        children: 0,
        extras: ['trf-in'],
        firstName: 'Awa',
        lastName: 'Test',
        email: GUEST.email,
        phone: GUEST.phone,
        country: null,
        language: 'fr',
        arrivalTime: '15 h – 18 h',
        message: null,
      });
    });

    it('sends only once, even with several clicks while sending', async () => {
      const pending = new Subject<ReservationResult>();
      request.mockReturnValue(pending);
      const store = await atReview();
      store.send();
      store.send();
      expect(store.sending()).toBe(true);
      expect(request).toHaveBeenCalledTimes(1);
      pending.next(RESULT);
      pending.complete();
      await settle();
      expect(store.sending()).toBe(false);
      store.send();
      expect(request).toHaveBeenCalledTimes(1);
    });

    it('thanks with the API reference and amount, forgets the details, keeps no details stored', async () => {
      const store = await atReview();
      store.send();
      await settle();
      expect(store.step()).toBe('done');
      expect(store.done()).toEqual({ firstName: 'Awa', result: RESULT });
      expect(store.estimate()?.text).toMatch(/^435\s000\sFCFA$/);
      expect(store.details()).toEqual(EMPTY_DETAILS);
      expect(store.termsAccepted()).toBe(false);
      expect(navigations.at(-1)).toEqual({
        params: { in: STAY.in, out: STAY.out, room: 'standard', step: 'done' },
        replaceUrl: false,
      });
      const saved = sessionStorage.getItem(STORAGE_KEYS.booking) ?? '';
      expect(saved).toContain('RY-0042');
      expect(saved).not.toContain(GUEST.email);
      expect(saved).not.toContain('Test');
    });

    it('fills the hidden field only when a robot did, and thanks without a reference', async () => {
      request.mockReturnValue(of({ ...RESULT, reference: null, amount: null }));
      const store = await atReview();
      store.setHoneypot('https://spam.example.com');
      store.send();
      await settle();
      expect(request.mock.calls[0][0].website).toBe('https://spam.example.com');
      expect(store.step()).toBe('done');
      expect(store.done()?.result.reference).toBeNull();
      expect(store.estimate()?.text).toBe('Sur devis');
    });

    it('shows Merci again after a reload, and starts afresh anywhere else', async () => {
      const saved = {
        search: {
          checkIn: STAY.in,
          checkOut: STAY.out,
          rooms: 1,
          adults: 2,
          children: 0,
          category: null,
          accommodation: 'standard',
        },
        extras: [],
        sort: 'reco',
        reached: 'done',
        done: { firstName: 'Awa', result: RESULT },
      };
      const params = { in: STAY.in, out: STAY.out, room: 'standard', step: 'done' };
      const store = setup(params, saved);
      await start(store);
      expect(store.step()).toBe('done');
      expect(store.selected()?.slug).toBe('standard');
      // Plus de disponibilités ni de devis : la demande envoyée est affichée telle quelle.
      expect(availability).not.toHaveBeenCalled();
      expect(quote).not.toHaveBeenCalled();

      TestBed.resetTestingModule();
      route = new FakeRoute();
      const fresh = setup({}, saved);
      await start(fresh);
      expect(fresh.step()).toBe('stay');
      expect(fresh.done()).toBeNull();
      expect(fresh.search().accommodation).toBe('');
    });

    it('forgets the request when going back from Merci (a new request needs the details again)', async () => {
      const store = await atReview();
      store.send();
      await settle();
      route.params.next(
        convertToParamMap({ in: STAY.in, out: STAY.out, room: 'standard', step: 'review' }),
      );
      await settle();
      expect(store.done()).toBeNull();
      expect(store.step()).toBe('details');
      expect(store.details()).toEqual(EMPTY_DETAILS);
    });

    it('goes back to the stay when the rooms are gone (409), and reloads the availability', async () => {
      request.mockReturnValue(
        throwError(() => httpError(409, { code: 'NOT_ENOUGH_ROOMS', conflicts: [] })),
      );
      const store = await atReview();
      const calls = availability.mock.calls.length;
      store.send();
      await settle();
      expect(store.step()).toBe('stay');
      expect(store.stayMessage()).toContain('plus assez de chambres');
      expect(availability.mock.calls.length).toBe(calls + 1);
      expect(store.sending()).toBe(false);
    });

    it('goes back to the stay when the accommodation is no longer offered (404)', async () => {
      request.mockReturnValue(
        throwError(() => httpError(404, { code: 'ACCOMMODATION_NOT_FOUND' })),
      );
      const store = await atReview();
      store.send();
      await settle();
      expect(store.step()).toBe('stay');
      expect(store.search().accommodation).toBe('');
      expect(store.accommodations().map((item) => item.slug)).not.toContain('standard');
      expect(store.stayMessage()).toBe("Cet hébergement n'est plus proposé.");
    });

    it('reopens the details on a refused field (400), with the field marked', async () => {
      request.mockReturnValue(
        throwError(() =>
          httpError(400, { code: 'VALIDATION_FAILED', errors: { phone: 'INVALID_PHONE' } }),
        ),
      );
      const store = await atReview();
      store.send();
      await settle();
      expect(store.step()).toBe('details');
      expect(store.fieldErrors()).toEqual({ phone: 'INVALID_PHONE' });
      expect(store.detailsMessage()).toMatch(/^Téléphone : Numéro de téléphone invalide/);
      // Les coordonnées saisies restent : il n'y a qu'à corriger.
      expect(store.details().email).toBe(GUEST.email);
    });

    it('goes back to the stay on a refused date (400), the dates to choose again', async () => {
      request.mockReturnValue(
        throwError(() =>
          httpError(400, { code: 'VALIDATION_FAILED', errors: { checkIn: 'PAST_DATE' } }),
        ),
      );
      const store = await atReview();
      store.send();
      await settle();
      expect(store.step()).toBe('stay');
      expect(store.search().checkIn).toBe('');
      expect(store.stayMessage()).toBe('Cette date est déjà passée.');
    });

    it.each([
      [429, { code: 'TOO_MANY_REQUESTS' }, "Trop d'envois en peu de temps"],
      [503, { code: 'INTERNAL_ERROR' }, 'momentanément indisponible'],
      [0, {}, 'peut-être partie'],
    ])('stays on the review after a %s answer, with its message', async (status, body, text) => {
      request.mockReturnValue(
        throwError(() =>
          status ? httpError(status, body) : new HttpErrorResponse({ status: 0, error: null }),
        ),
      );
      const store = await atReview();
      store.send();
      await settle();
      expect(store.step()).toBe('review');
      expect(store.reviewMessage()).toContain(text);
      expect(store.sending()).toBe(false);
    });

    it('warns that the request may have gone after the time limit (simulated time)', async () => {
      request.mockReturnValue(new Subject<ReservationResult>());
      const store = await atReview();
      store.send();
      await settle(REQUEST_TIMEOUT_MS - 1);
      expect(store.sending()).toBe(true);
      await settle(1);
      expect(store.sending()).toBe(false);
      expect(store.reviewMessage()).toContain('peut-être partie');
      expect(store.step()).toBe('review');
    });
  });
});
