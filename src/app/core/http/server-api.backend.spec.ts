import { FetchBackend, HttpErrorResponse, HttpRequest, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { NEVER, firstValueFrom, of } from 'rxjs';
import { apiContext } from './api-request';
import { SERVER_API_CACHE, ServerApiCache } from './server-api-cache';
import { SERVER_API_TIMEOUT_MS, ServerApiBackend } from './server-api.backend';

const URL = 'http://api.example.com/api/accommodations';

describe('ServerApiBackend', () => {
  let fetchBackend: { handle: ReturnType<typeof vi.fn> };
  let backend: ServerApiBackend;

  beforeEach(() => {
    fetchBackend = { handle: vi.fn(() => of(new HttpResponse({ status: 200, body: ['a'] }))) };
    TestBed.configureTestingModule({
      providers: [
        ServerApiBackend,
        { provide: FetchBackend, useValue: fetchBackend },
        { provide: SERVER_API_CACHE, useValue: new ServerApiCache() },
      ],
    });
    backend = TestBed.inject(ServerApiBackend);
  });

  afterEach(() => vi.useRealTimers());

  it('keeps the public data marked serverCache for 60 seconds', async () => {
    const request = new HttpRequest('GET', URL, { context: apiContext({ serverCache: true }) });
    await firstValueFrom(backend.handle(request));
    await firstValueFrom(backend.handle(request));
    expect(fetchBackend.handle).toHaveBeenCalledTimes(1);
  });

  it('always calls the API for availability and form submissions', async () => {
    const availability = new HttpRequest('GET', URL, { context: apiContext() });
    const booking = new HttpRequest(
      'POST',
      URL,
      {},
      { context: apiContext({ serverCache: true }) },
    );
    for (const request of [availability, availability, booking, booking]) {
      await firstValueFrom(backend.handle(request));
    }
    expect(fetchBackend.handle).toHaveBeenCalledTimes(4);
  });

  it('stops waiting for the API after the time limit', async () => {
    vi.useFakeTimers();
    fetchBackend.handle.mockReturnValue(NEVER);
    const result = firstValueFrom(
      backend.handle(new HttpRequest('GET', URL, { context: apiContext() })),
    ).catch((caught: unknown) => caught);
    await vi.advanceTimersByTimeAsync(SERVER_API_TIMEOUT_MS);
    const error = await result;
    expect(error).toBeInstanceOf(HttpErrorResponse);
    expect(error).toMatchObject({ status: 0 });
  });

  it('sends other requests as they are', async () => {
    const request = new HttpRequest('GET', '/assets/data.json');
    await firstValueFrom(backend.handle(request));
    await firstValueFrom(backend.handle(request));
    expect(fetchBackend.handle).toHaveBeenCalledTimes(2);
  });
});
