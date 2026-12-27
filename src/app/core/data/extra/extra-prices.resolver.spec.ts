import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { Extra } from './extra.model';
import { ExtraService } from './extra.service';
import { ApiError } from '../../http/api-error';
import { ExtraPrices, NO_PRICES } from './extra-prices';
import { extraPricesResolver } from './extra-prices.resolver';

function resolve(list: () => Observable<Extra[]>): Promise<ExtraPrices> {
  TestBed.configureTestingModule({ providers: [{ provide: ExtraService, useValue: { list } }] });
  return firstValueFrom(
    TestBed.runInInjectionContext(
      () =>
        extraPricesResolver(
          {} as ActivatedRouteSnapshot,
          {} as RouterStateSnapshot,
        ) as Observable<ExtraPrices>,
    ),
  );
}

describe('extraPricesResolver', () => {
  it('reads the amounts from the API extras', async () => {
    const transfer: Extra = {
      code: 'trf-in',
      name: { fr: 'Navette', en: 'Shuttle' },
      description: { fr: '', en: '' },
      price: 41_000,
      billing: 'FLAT',
      onRequest: false,
    };
    expect(await resolve(() => of([transfer]))).toEqual({
      transfer: 41_000,
      driver: null,
      extraBed: null,
    });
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
