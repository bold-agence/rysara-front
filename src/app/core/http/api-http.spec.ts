import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { SERVER_RUNTIME_CONFIG } from '../config/runtime-config.token';
import { AccommodationService } from '../data/accommodation/accommodation.service';
import { AvailabilityService } from '../data/availability/availability.service';
import { ExtraService } from '../data/extra/extra.service';
import { HotelSettingsService } from '../data/settings/hotel-settings.service';
import { IconService } from '../data/icon/icon.service';
import { MessageService } from '../data/message/message.service';
import { ReservationService } from '../data/reservation/reservation.service';
import { ApiError } from './api-error';
import { apiBaseUrlInterceptor } from './api-base-url.interceptor';
import { apiErrorInterceptor } from './api-error.interceptor';
import { API_REQUEST } from './api-request';

const API = 'https://api.example.com/api';
const CONFIG = { apiUrl: API, siteUrl: 'https://www.example.com' };

/** Laisse les promesses en cours (lecture de /config.json) se terminer. */
const settle = () => new Promise((resolve) => setTimeout(resolve));

function setUp(providers: unknown[] = []) {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([apiErrorInterceptor, apiBaseUrlInterceptor])),
      provideHttpClientTesting(),
      ...(providers as never[]),
    ],
  });
  return TestBed.inject(HttpTestingController);
}

describe('API requests in the browser', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('reads /config.json once, then calls the public API address', async () => {
    const http = setUp();
    const accommodations = TestBed.inject(AccommodationService);
    const first = firstValueFrom(accommodations.list());
    const second = firstValueFrom(accommodations.getBySlug('studio test'));
    http.expectOne('/config.json').flush(CONFIG);
    await settle();

    const list = http.expectOne(`${API}/accommodations`);
    expect(list.request.method).toBe('GET');
    expect(list.request.context.get(API_REQUEST)).toEqual({ serverCache: true });
    list.flush([{ slug: 'studio-test' }]);
    http.expectOne(`${API}/accommodations/studio%20test`).flush({ slug: 'studio-test' });

    expect(await first).toEqual([{ slug: 'studio-test' }]);
    expect(await second).toEqual({ slug: 'studio-test' });
  });

  it('turns an API error into an ApiError', async () => {
    const http = setUp();
    const result = firstValueFrom(TestBed.inject(AccommodationService).getBySlug('hidden'));
    http.expectOne('/config.json').flush(CONFIG);
    await settle();
    http
      .expectOne(`${API}/accommodations/hidden`)
      .flush(
        { statusCode: 404, code: 'ACCOMMODATION_NOT_FOUND', message: 'Accommodation not found' },
        { status: 404, statusText: 'Not Found' },
      );
    const error = await result.catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 404, code: 'ACCOMMODATION_NOT_FOUND' });
  });

  it('gives NO_RESPONSE when /config.json cannot be read, and asks again next time', async () => {
    const http = setUp();
    const icons = TestBed.inject(IconService);
    const failed = firstValueFrom(icons.list()).catch((caught: unknown) => caught);
    http.expectOne('/config.json').flush('down', { status: 502, statusText: 'Bad Gateway' });
    expect(await failed).toMatchObject({ status: 0, code: 'NO_RESPONSE' });

    const retried = firstValueFrom(icons.list());
    http.expectOne('/config.json').flush(CONFIG);
    await settle();
    http.expectOne(`${API}/icons`).flush([]);
    expect(await retried).toEqual([]);
  });

  it('rejects a /config.json without the expected shape', async () => {
    const http = setUp();
    const failed = firstValueFrom(TestBed.inject(ExtraService).list()).catch(
      (caught: unknown) => caught,
    );
    http.expectOne('/config.json').flush({ unexpected: true });
    expect(await failed).toMatchObject({ code: 'NO_RESPONSE' });
  });

  it('leaves requests that are not for the API untouched', async () => {
    const http = setUp();
    const result = firstValueFrom(TestBed.inject(HttpClient).get('/assets/data.json'));
    http.expectOne('/assets/data.json').flush({ ok: true });
    expect(await result).toEqual({ ok: true });
  });
});

describe('API requests during server rendering', () => {
  const serverConfig = { ...CONFIG, apiServerUrl: 'http://api.internal.example:3000/api' };

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('uses the internal address without reading /config.json', async () => {
    const http = setUp([{ provide: SERVER_RUNTIME_CONFIG, useValue: serverConfig }]);
    const result = firstValueFrom(TestBed.inject(HotelSettingsService).get());
    await settle();
    http.expectOne(`${serverConfig.apiServerUrl}/settings`).flush({ checkInTime: '14:00' });
    expect(await result).toEqual({ checkInTime: '14:00' });
  });

  it('sends the availability query, the booking request and the contact message', async () => {
    const http = setUp([{ provide: SERVER_RUNTIME_CONFIG, useValue: serverConfig }]);
    const base = serverConfig.apiServerUrl;

    const availability = firstValueFrom(
      TestBed.inject(AvailabilityService).checkStay({
        checkIn: '2030-03-01',
        checkOut: '2030-03-04',
      }),
    );
    await settle();
    const availabilityRequest = http.expectOne((request) => request.url === `${base}/availability`);
    expect(availabilityRequest.request.params.get('checkIn')).toBe('2030-03-01');
    expect(availabilityRequest.request.params.get('checkOut')).toBe('2030-03-04');
    expect(availabilityRequest.request.params.has('roomCount')).toBe(false);
    expect(availabilityRequest.request.context.get(API_REQUEST)).toEqual({ serverCache: false });
    availabilityRequest.flush([]);
    await availability;

    const forTwoRooms = firstValueFrom(
      TestBed.inject(AvailabilityService).checkStay({
        checkIn: '2030-03-01',
        checkOut: '2030-03-04',
        roomCount: 2,
      }),
    );
    await settle();
    const twoRoomsRequest = http.expectOne((request) => request.url === `${base}/availability`);
    expect(twoRoomsRequest.request.params.get('roomCount')).toBe('2');
    twoRoomsRequest.flush([]);
    await forTwoRooms;

    const stay = {
      accommodation: 'chambre-test',
      checkIn: '2030-03-01',
      checkOut: '2030-03-04',
      roomCount: 1,
      adults: 2,
      children: 0,
      extras: ['trf-in'],
    };
    const quoted = firstValueFrom(TestBed.inject(ReservationService).quote(stay));
    await settle();
    const quoteRequest = http.expectOne(`${base}/reservations/quote`);
    expect(quoteRequest.request.method).toBe('POST');
    expect(quoteRequest.request.body).toEqual(stay);
    expect(quoteRequest.request.context.get(API_REQUEST)).toEqual({ serverCache: false });
    quoteRequest.flush({ amount: 432_500 });
    expect(await quoted).toMatchObject({ amount: 432_500 });

    const reservation = {
      accommodation: 'studio-test',
      checkIn: '2030-03-01',
      checkOut: '2030-03-08',
      adults: 2,
      firstName: 'Awa',
      lastName: 'Exemple',
      email: 'awa@example.com',
      phone: '+221 70 000 00 00',
    };
    const booked = firstValueFrom(TestBed.inject(ReservationService).request(reservation));
    await settle();
    const bookingRequest = http.expectOne(`${base}/reservations`);
    expect(bookingRequest.request.method).toBe('POST');
    expect(bookingRequest.request.body).toEqual(reservation);
    bookingRequest.flush({ reference: 'RY-0001', status: 'PENDING' });
    expect(await booked).toMatchObject({ reference: 'RY-0001' });

    const message = {
      fullName: 'Awa Exemple',
      email: 'awa@example.com',
      subject: 'STAY' as const,
      body: 'Bonjour',
    };
    const sent = firstValueFrom(TestBed.inject(MessageService).send(message));
    await settle();
    const messageRequest = http.expectOne(`${base}/messages`);
    expect(messageRequest.request.method).toBe('POST');
    expect(messageRequest.request.body).toEqual(message);
    messageRequest.flush({ received: true });
    expect(await sent).toEqual({ received: true });
  });
});
