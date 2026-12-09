import { HttpErrorResponse } from '@angular/common/http';
import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, ParamMap, Router, convertToParamMap } from '@angular/router';
import { BehaviorSubject, Observable, Subject, of, throwError } from 'rxjs';
import { StayAvailability } from '../../core/data/availability/availability.model';
import { AvailabilityService } from '../../core/data/availability/availability.service';
import { Extra } from '../../core/data/extra/extra.model';
import { StayQuote } from '../../core/data/reservation/reservation.model';
import { ReservationService } from '../../core/data/reservation/reservation.service';
import { CURRENT_LANG } from '../../core/i18n/current-lang';
import { STORAGE_KEYS } from '../../core/platform/storage-keys';
import { testRoom, testStudio } from '../../testing/accommodations';
import { testAvailability, testQuote } from '../../testing/stays';
import { BookingStore, QUOTE_DEBOUNCE_MS } from './booking.store';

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
        { provide: ReservationService, useValue: { quote } },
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

    it('never opens a step that is not available yet', () => {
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
      expect(store.estimate()).toMatchObject({ text: '400 000 FCFA', pending: false });
      store.toggleExtra('trf-in', true);
      await settle();
      expect(store.estimate()).toMatchObject({ text: '400 000 FCFA', pending: true });
      await settle(QUOTE_DEBOUNCE_MS);
      pending.next(testQuote({ amount: null }));
      await settle();
      expect(store.estimate()).toMatchObject({ text: 'Sur devis', pending: false });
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
});
