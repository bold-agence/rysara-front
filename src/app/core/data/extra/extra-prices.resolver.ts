import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { ExtraService } from './extra.service';
import { ExtraPrices, NO_PRICES, extraPrices } from './extra-prices';

/**
 * Montants des pages Contact et Conditions générales, lus dans l'API à chaque rendu (cache serveur
 * de 60 s). Si l'API ne répond pas, la page s'affiche quand même, sans montant.
 */
export const extraPricesResolver: ResolveFn<ExtraPrices> = () =>
  inject(ExtraService)
    .list()
    .pipe(
      map((extras) => extraPrices(extras)),
      catchError(() => of(NO_PRICES)),
    );
