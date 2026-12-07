import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { RuntimeConfigService } from '../config/runtime-config.service';
import { apiRequestOptions, joinApiUrl } from './api-request';

/**
 * Complète le chemin d'une requête vers l'API (`/accommodations`) avec l'adresse de l'API :
 * l'adresse interne côté serveur si elle est fournie, l'adresse publique (/config.json) dans le
 * navigateur.
 */
export const apiBaseUrlInterceptor: HttpInterceptorFn = (request, next) => {
  if (!apiRequestOptions(request)) {
    return next(request);
  }
  const config = inject(RuntimeConfigService);
  return from(config.apiBaseUrl()).pipe(
    catchError(() =>
      throwError(
        () => new HttpErrorResponse({ status: 0, statusText: 'Runtime config unavailable' }),
      ),
    ),
    switchMap((baseUrl) => next(request.clone({ url: joinApiUrl(baseUrl, request.url) }))),
  );
};
