import { PLATFORM_ID, TransferState, makeStateKey } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Observable, Subject, firstValueFrom, of, throwError } from 'rxjs';
import { TEST_HOTEL_INFO, TEST_HOTEL_SETTINGS } from '../../../testing/hotel-info';
import { HotelInfo } from './hotel-info';
import { HOTEL_INFO_RETRY_MS, HotelInfoStore } from './hotel-info.store';
import { HotelSettings } from './hotel-settings.model';
import { HotelSettingsService } from './hotel-settings.service';

const KEY = makeStateKey<HotelInfo | null>('ry-hotel-info');

describe('HotelInfoStore', () => {
  let get: ReturnType<typeof vi.fn<() => Observable<HotelSettings>>>;

  function setup(platform: 'browser' | 'server', serverValue?: HotelInfo | null) {
    get = vi.fn<() => Observable<HotelSettings>>(() => of(TEST_HOTEL_SETTINGS));
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: platform },
        { provide: HotelSettingsService, useValue: { get } },
      ],
    });
    if (serverValue !== undefined) {
      TestBed.inject(TransferState).set(KEY, serverValue);
    }
    return TestBed.inject(HotelInfoStore);
  }

  afterEach(() => vi.useRealTimers());

  it('reads GET /api/settings once, then serves the same coordinates', async () => {
    const store = setup('browser');
    expect(store.info()).toBeNull();
    expect(await firstValueFrom(store.load())).toEqual(TEST_HOTEL_INFO);
    expect(await firstValueFrom(store.load())).toEqual(TEST_HOTEL_INFO);
    expect(get).toHaveBeenCalledTimes(1);
    expect(store.info()).toEqual(TEST_HOTEL_INFO);
  });

  it('shares a request in flight', async () => {
    const store = setup('browser');
    const answer = new Subject<HotelSettings>();
    get.mockReturnValue(answer);
    const first = firstValueFrom(store.load());
    const second = firstValueFrom(store.load());
    answer.next(TEST_HOTEL_SETTINGS);
    answer.complete();
    expect(await first).toEqual(TEST_HOTEL_INFO);
    expect(await second).toEqual(TEST_HOTEL_INFO);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('without an answer: no coordinates, a new try only after a minute', async () => {
    vi.useFakeTimers();
    const store = setup('browser');
    get.mockReturnValue(throwError(() => new Error('down')));
    expect(await firstValueFrom(store.load())).toBeNull();
    expect(store.info()).toBeNull();
    store.refresh();
    expect(get).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(HOTEL_INFO_RETRY_MS);
    get.mockReturnValue(of(TEST_HOTEL_SETTINGS));
    store.refresh();
    expect(get).toHaveBeenCalledTimes(2);
    expect(store.info()).toEqual(TEST_HOTEL_INFO);
  });

  it('treats an unusable answer like no answer', async () => {
    const store = setup('browser');
    get.mockReturnValue(of({ ...TEST_HOTEL_SETTINGS, phone: '' }));
    expect(await firstValueFrom(store.load())).toBeNull();
    expect(store.info()).toBeNull();
  });

  it('server: places what it read in the page, coordinates or none', async () => {
    const store = setup('server');
    await firstValueFrom(store.load());
    expect(TestBed.inject(TransferState).get(KEY, undefined)).toEqual(TEST_HOTEL_INFO);
  });

  it('browser: takes the server coordinates without a new request', async () => {
    const store = setup('browser', TEST_HOTEL_INFO);
    expect(store.info()).toEqual(TEST_HOTEL_INFO);
    expect(await firstValueFrom(store.load())).toEqual(TEST_HOTEL_INFO);
    expect(get).not.toHaveBeenCalled();
  });

  it('browser: no request while hydrating a page the server rendered without coordinates', async () => {
    const store = setup('browser', null);
    expect(store.info()).toBeNull();
    store.refresh();
    expect(await firstValueFrom(store.load())).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });
});
