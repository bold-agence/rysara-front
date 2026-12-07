import { HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { toApiError } from './api-error';
import { apiRequestOptions } from './api-request';

/**
 * Toute erreur d'un appel à l'API devient une ApiError (code stable, sans le message anglais).
 * Placé en premier : il couvre aussi l'échec de lecture de /config.json.
 */
export const apiErrorInterceptor: HttpInterceptorFn = (request, next) => {
  if (!apiRequestOptions(request)) {
    return next(request);
  }
  return next(request).pipe(catchError((error: unknown) => throwError(() => toApiError(error))));
};
