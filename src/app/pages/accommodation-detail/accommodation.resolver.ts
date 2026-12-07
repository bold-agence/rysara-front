import { inject } from '@angular/core';
import { RedirectCommand, ResolveFn, Router } from '@angular/router';
import { catchError, of } from 'rxjs';
import { Accommodation } from '../../core/data/accommodation/accommodation.model';
import { AccommodationService } from '../../core/data/accommodation/accommodation.service';
import { statusPageRedirect } from '../../core/navigation/status-pages';

/**
 * Hébergement de l'adresse (`slug`). Inconnu ou masqué : page 404 ; API indisponible : page 503,
 * sous la même adresse.
 */
export const accommodationResolver: ResolveFn<Accommodation | RedirectCommand> = (route) => {
  const router = inject(Router);
  return inject(AccommodationService)
    .getBySlug(route.paramMap.get('slug') ?? '')
    .pipe(catchError((error: unknown) => of(statusPageRedirect(router, error))));
};
