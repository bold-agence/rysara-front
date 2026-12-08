import { inject } from '@angular/core';
import { RedirectCommand, ResolveFn, Router } from '@angular/router';
import { catchError, of } from 'rxjs';
import { AccommodationCatalogService } from '../../core/data/accommodation/accommodation-catalog.service';
import { Accommodation } from '../../core/data/accommodation/accommodation.model';
import { statusPageRedirect } from '../../core/navigation/status-pages';

/** Hébergements en ligne de la page Nos hébergements ; API indisponible : page 503 sous la même adresse. */
export const accommodationsResolver: ResolveFn<Accommodation[] | RedirectCommand> = () => {
  const router = inject(Router);
  return inject(AccommodationCatalogService)
    .online()
    .pipe(catchError((error: unknown) => of(statusPageRedirect(router, error))));
};
