import { HttpErrorResponse, HttpEvent, HttpResponse } from '@angular/common/http';
import { InjectionToken } from '@angular/core';
import {
  Observable,
  catchError,
  filter,
  finalize,
  map,
  of,
  shareReplay,
  take,
  tap,
  throwError,
} from 'rxjs';

/** Durée pendant laquelle une réponse est resservie sans appeler l'API. */
export const SERVER_API_CACHE_TTL_MS = 60_000;

/** Nombre maximal de réponses gardées (les plus anciennes partent d'abord). */
const MAX_ENTRIES = 300;

interface CacheEntry {
  readonly response: HttpResponse<unknown>;
  readonly storedAt: number;
}

/**
 * Cache des réponses de l'API pour le rendu serveur, partagé par toutes les requêtes du processus
 * Node (une instance créée dans app.config.server.ts).
 * - Une réponse de moins de 60 s est resservie sans appeler l'API : moins d'appels, et la limite de
 *   100 requêtes par minute de l'API n'est pas atteinte par le serveur du site.
 * - Si l'API tombe (aucune réponse, erreur 5xx, 429), la dernière réponse valide est resservie, même
 *   plus ancienne. Une erreur 4xx (hébergement masqué : 404) n'est jamais masquée par le cache.
 * - Deux rendus qui demandent la même adresse en même temps ne font qu'un appel.
 */
export class ServerApiCache {
  private readonly entries = new Map<string, CacheEntry>();
  private readonly inFlight = new Map<string, Observable<HttpResponse<unknown>>>();

  constructor(
    private readonly ttlMs = SERVER_API_CACHE_TTL_MS,
    private readonly now: () => number = Date.now,
  ) {}

  /** Réponse pour `key` : depuis le cache si elle est fraîche, sinon par `load`. */
  fetch(
    key: string,
    load: () => Observable<HttpEvent<unknown>>,
  ): Observable<HttpResponse<unknown>> {
    const entry = this.entries.get(key);
    if (entry && this.now() - entry.storedAt < this.ttlMs) {
      return of(copy(entry.response));
    }
    let shared = this.inFlight.get(key);
    if (!shared) {
      shared = load().pipe(
        filter((event): event is HttpResponse<unknown> => event instanceof HttpResponse),
        take(1),
        tap((response) => this.store(key, response)),
        catchError((error: unknown) => {
          const stale = this.entries.get(key);
          if (stale && isApiDown(error)) {
            console.warn(`API unavailable, serving cached response for ${key}`);
            return of(stale.response);
          }
          return throwError(() => error);
        }),
        finalize(() => this.inFlight.delete(key)),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
      this.inFlight.set(key, shared);
    }
    return shared.pipe(map(copy));
  }

  clear(): void {
    this.entries.clear();
  }

  private store(key: string, response: HttpResponse<unknown>): void {
    this.entries.delete(key);
    this.entries.set(key, { response, storedAt: this.now() });
    if (this.entries.size > MAX_ENTRIES) {
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) {
        this.entries.delete(oldest);
      }
    }
  }
}

/** Panne de l'API : pas de réponse, erreur du serveur, ou trop de requêtes. */
function isApiDown(error: unknown): boolean {
  if (!(error instanceof HttpErrorResponse)) {
    return true;
  }
  return error.status === 0 || error.status >= 500 || error.status === 429;
}

/** Chaque rendu reçoit sa propre copie : une page ne peut pas modifier la réponse d'une autre. */
function copy(response: HttpResponse<unknown>): HttpResponse<unknown> {
  return response.clone({ body: structuredClone(response.body) });
}

/** Instance partagée, fournie seulement côté serveur. */
export const SERVER_API_CACHE = new InjectionToken<ServerApiCache>('SERVER_API_CACHE');
