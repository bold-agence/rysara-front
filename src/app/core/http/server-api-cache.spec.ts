import { HttpErrorResponse, HttpEvent, HttpResponse } from '@angular/common/http';
import { Observable, Subject, firstValueFrom, of, throwError } from 'rxjs';
import { ServerApiCache } from './server-api-cache';

const KEY = 'http://api.example.com/api/accommodations';

function ok(body: unknown): Observable<HttpEvent<unknown>> {
  return of(new HttpResponse({ status: 200, body }));
}

function failure(status: number): Observable<HttpEvent<unknown>> {
  return throwError(() => new HttpErrorResponse({ status, error: { code: 'X' } }));
}

describe('ServerApiCache', () => {
  let time: number;
  let cache: ServerApiCache;

  beforeEach(() => {
    time = 1_000_000;
    cache = new ServerApiCache(60_000, () => time);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => vi.restoreAllMocks());

  it('serves a fresh response without calling the API again', async () => {
    const load = vi.fn(() => ok([{ slug: 'studio-test' }]));
    await firstValueFrom(cache.fetch(KEY, load));
    time += 59_000;
    const second = await firstValueFrom(cache.fetch(KEY, load));
    expect(load).toHaveBeenCalledTimes(1);
    expect(second.body).toEqual([{ slug: 'studio-test' }]);
  });

  it('calls the API again after 60 seconds', async () => {
    const load = vi.fn(() => ok({ version: load.mock.calls.length }));
    await firstValueFrom(cache.fetch(KEY, load));
    time += 60_000;
    const second = await firstValueFrom(cache.fetch(KEY, load));
    expect(load).toHaveBeenCalledTimes(2);
    expect(second.body).toEqual({ version: 2 });
  });

  it('gives each caller its own copy of the body', async () => {
    await firstValueFrom(cache.fetch(KEY, () => ok({ name: 'Studio Test' })));
    const first = await firstValueFrom(cache.fetch(KEY, () => ok(null)));
    (first.body as { name: string }).name = 'changed';
    const second = await firstValueFrom(cache.fetch(KEY, () => ok(null)));
    expect(second.body).toEqual({ name: 'Studio Test' });
  });

  it.each([0, 500, 503, 429])(
    'serves the last valid response when the API fails with %i',
    async (status) => {
      await firstValueFrom(cache.fetch(KEY, () => ok(['stale'])));
      time += 3_600_000;
      const response = await firstValueFrom(cache.fetch(KEY, () => failure(status)));
      expect(response.body).toEqual(['stale']);
      expect(console.warn).toHaveBeenCalledOnce();
    },
  );

  it('never hides a 4xx answer (hidden accommodation) behind an old response', async () => {
    await firstValueFrom(cache.fetch(KEY, () => ok({ slug: 'studio-test' })));
    time += 61_000;
    await expect(firstValueFrom(cache.fetch(KEY, () => failure(404)))).rejects.toMatchObject({
      status: 404,
    });
  });

  it('passes the error on when nothing was ever cached', async () => {
    await expect(firstValueFrom(cache.fetch(KEY, () => failure(0)))).rejects.toMatchObject({
      status: 0,
    });
  });

  it('makes a single API call for simultaneous requests', async () => {
    const response = new Subject<HttpEvent<unknown>>();
    const load = vi.fn(() => response.asObservable());
    const first = firstValueFrom(cache.fetch(KEY, load));
    const second = firstValueFrom(cache.fetch(KEY, load));
    response.next(new HttpResponse({ status: 200, body: 'shared' }));
    response.complete();
    expect((await first).body).toBe('shared');
    expect((await second).body).toBe('shared');
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('forgets everything on clear()', async () => {
    const load = vi.fn(() => ok('value'));
    await firstValueFrom(cache.fetch(KEY, load));
    cache.clear();
    await firstValueFrom(cache.fetch(KEY, load));
    expect(load).toHaveBeenCalledTimes(2);
  });
});
