import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { Extra } from '../../core/data/extra/extra.model';
import { ExtraService } from '../../core/data/extra/extra.service';
import { ApiError } from '../../core/http/api-error';
import { ContactPrices, NO_PRICES } from './contact-prices';
import { contactPricesResolver } from './contact.resolver';

function resolve(list: () => Observable<Extra[]>): Promise<ContactPrices> {
  TestBed.configureTestingModule({ providers: [{ provide: ExtraService, useValue: { list } }] });
  return firstValueFrom(
    TestBed.runInInjectionContext(
      () =>
        contactPricesResolver(
          {} as ActivatedRouteSnapshot,
          {} as RouterStateSnapshot,
        ) as Observable<ContactPrices>,
    ),
  );
}

describe('contactPricesResolver', () => {
  it('reads the amounts from the API extras', async () => {
    const transfer: Extra = {
      code: 'trf-in',
      name: { fr: 'Navette', en: 'Shuttle' },
      description: { fr: '', en: '' },
      price: 41_000,
      billing: 'FLAT',
      onRequest: false,
    };
    expect(await resolve(() => of([transfer]))).toEqual({ transfer: 41_000, driver: null });
  });

  it('renders the page without amounts when the API does not answer', async () => {
    expect(await resolve(() => throwError(() => new ApiError(0, 'NO_RESPONSE')))).toEqual(
      NO_PRICES,
    );
    TestBed.resetTestingModule();
    expect(await resolve(() => throwError(() => new ApiError(503, 'INTERNAL_ERROR')))).toEqual(
      NO_PRICES,
    );
  });
});
