import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { testRoom } from '../../../testing/accommodations';
import { AccommodationCatalogService, CATALOG_TTL_MS } from './accommodation-catalog.service';

describe('AccommodationCatalogService', () => {
  let http: HttpTestingController;
  let catalog: AccommodationCatalogService;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    catalog = TestBed.inject(AccommodationCatalogService);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  it('shares one call between the pages and the panel, then asks again after 60 s', async () => {
    const first = firstValueFrom(catalog.online());
    const second = firstValueFrom(catalog.online());
    http.expectOne('/accommodations').flush([testRoom()]);
    expect((await first)[0].slug).toBe('chambre-test');
    expect((await second)[0].slug).toBe('chambre-test');

    vi.advanceTimersByTime(CATALOG_TTL_MS - 1);
    await firstValueFrom(catalog.online());
    http.expectNone('/accommodations');

    vi.advanceTimersByTime(1);
    const fresh = firstValueFrom(catalog.online());
    http.expectOne('/accommodations').flush([]);
    expect(await fresh).toEqual([]);
  });

  it('does not keep an error: the next call asks the API again', async () => {
    const failed = firstValueFrom(catalog.online());
    http.expectOne('/accommodations').flush(null, { status: 503, statusText: 'Unavailable' });
    await expect(failed).rejects.toBeTruthy();

    const retry = firstValueFrom(catalog.online());
    http.expectOne('/accommodations').flush([testRoom()]);
    expect((await retry).length).toBe(1);
  });
});
