import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { ExtraService } from '../../core/data/extra/extra.service';
import { ContactPrices, NO_PRICES, contactPrices } from './contact-prices';

/**
 * Montants de la page Contact, lus dans l'API à chaque rendu (cache serveur de 60 s). Si l'API ne
 * répond pas, la page s'affiche quand même, sans montant : les coordonnées restent lisibles.
 */
export const contactPricesResolver: ResolveFn<ContactPrices> = () =>
  inject(ExtraService)
    .list()
    .pipe(
      map((extras) => contactPrices(extras)),
      catchError(() => of(NO_PRICES)),
    );
