import {
  FetchBackend,
  HttpBackend,
  HttpErrorResponse,
  HttpEvent,
  HttpRequest,
} from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, throwError, timeout } from 'rxjs';
import { apiRequestOptions } from './api-request';
import { SERVER_API_CACHE } from './server-api-cache';

/** Au-delà, le rendu serveur n'attend plus l'API (la page « indisponible » ou le cache prend le relais). */
export const SERVER_API_TIMEOUT_MS = 5_000;

/**
 * Envoi des requêtes côté serveur (remplace HttpBackend dans app.config.server.ts) :
 * délai maximal pour les appels à l'API, et cache de 60 s pour les données marquées `serverCache`.
 * Il est placé SOUS le transfer cache d'Angular : une réponse servie par ce cache est quand même
 * transmise au navigateur dans la page, qui ne redemande rien à l'API.
 */
@Injectable()
export class ServerApiBackend implements HttpBackend {
  private readonly fetchBackend = inject(FetchBackend);
  private readonly cache = inject(SERVER_API_CACHE);

  handle(request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> {
    const options = apiRequestOptions(request);
    if (!options) {
      return this.fetchBackend.handle(request);
    }
    const send = () =>
      this.fetchBackend.handle(request).pipe(
        timeout({
          each: SERVER_API_TIMEOUT_MS,
          with: () =>
            throwError(
              () =>
                new HttpErrorResponse({
                  status: 0,
                  statusText: 'API timeout',
                  url: request.urlWithParams,
                }),
            ),
        }),
      );
    if (!options.serverCache || request.method !== 'GET') {
      return send();
    }
    return this.cache.fetch(request.urlWithParams, send);
  }
}
