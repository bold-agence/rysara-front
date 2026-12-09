import { inject } from '@angular/core';
import { RedirectCommand, ResolveFn, Router } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { AccommodationCatalogService } from '../../core/data/accommodation/accommodation-catalog.service';
import { Accommodation } from '../../core/data/accommodation/accommodation.model';
import { Extra } from '../../core/data/extra/extra.model';
import { ExtraService } from '../../core/data/extra/extra.service';
import { statusPageRedirect } from '../../core/navigation/status-pages';

/** Données de la page Réservation. */
export interface BookingData {
  readonly accommodations: readonly Accommodation[];
  readonly extras: readonly Extra[];
}

/**
 * Hébergements et services en ligne. Sans hébergements (API indisponible) : page 503 sous la même
 * adresse ; sans services, la page s'affiche sans la liste des services.
 * Une adresse qui ne change que par ses paramètres (filtres, étapes) ne relance pas le resolver.
 */
export const bookingResolver: ResolveFn<BookingData | RedirectCommand> = () => {
  const router = inject(Router);
  return forkJoin({
    accommodations: inject(AccommodationCatalogService).online(),
    extras: inject(ExtraService)
      .list()
      .pipe(catchError(() => of<Extra[]>([]))),
  }).pipe(catchError((error: unknown) => of(statusPageRedirect(router, error))));
};
