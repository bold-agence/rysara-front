import {
  Injectable,
  Injector,
  PLATFORM_ID,
  TransferState,
  inject,
  makeStateKey,
  signal,
} from '@angular/core';
import { isPlatformServer } from '@angular/common';
import { Observable, catchError, finalize, map, of, shareReplay, tap } from 'rxjs';
import { HotelInfo, toHotelInfo } from './hotel-info';
import { HotelSettingsService } from './hotel-settings.service';

/** Coordonnées lues par le serveur, reprises telles quelles par le navigateur (même rendu). */
const INFO_KEY = makeStateKey<HotelInfo | null>('ry-hotel-info');

/** Après un échec, nouvel essai au plus tôt au changement de page suivant ce délai. */
export const HOTEL_INFO_RETRY_MS = 60_000;

/**
 * Coordonnées et horaires de l'hôtel (GET /api/settings), lus une fois pour tout le site : pied de
 * page, menu, pages, données structurées. `info()` vaut null tant qu'elles ne sont pas connues ou si
 * l'API ne répond pas : les composants s'affichent alors sans coordonnées.
 * - Serveur : lues avant la fin de la première navigation (resolver de la route racine, cache
 *   serveur de 60 s), puis placées dans la page.
 * - Navigateur : reprises de la page sans nouvelle requête (l'hydratation retrouve le même rendu, y
 *   compris sans coordonnées) ; après un échec, nouvel essai à un changement de page, au plus une
 *   fois par minute.
 */
@Injectable({ providedIn: 'root' })
export class HotelInfoStore {
  /** Le service HTTP n'est demandé qu'à la première lecture (les composants lisent seulement `info`). */
  private readonly injector = inject(Injector);
  private readonly transferState = inject(TransferState);
  private readonly isServer = isPlatformServer(inject(PLATFORM_ID));

  private readonly state = signal<HotelInfo | null>(null);
  readonly info = this.state.asReadonly();

  /** Heure du dernier échec (ms), null si aucun ; la valeur reprise du serveur compte comme lue. */
  private failedAt: number | null = null;
  private loaded = false;
  private pending: Observable<HotelInfo | null> | null = null;

  constructor() {
    if (!this.isServer && this.transferState.hasKey(INFO_KEY)) {
      const info = this.transferState.get(INFO_KEY, null);
      this.transferState.remove(INFO_KEY);
      this.state.set(info);
      this.loaded = info !== null;
      // Sans coordonnées au rendu serveur : pas de requête pendant l'hydratation.
      this.failedAt = info === null ? Date.now() : null;
    }
  }

  /**
   * Navigateur : nouvel essai en arrière-plan si les coordonnées manquent (la page change sans
   * l'attendre ; elles apparaissent à leur arrivée).
   */
  refresh(): void {
    if (!this.loaded && !this.pending) {
      this.load().subscribe();
    }
  }

  /** Coordonnées à jour (requête seulement si besoin) ; ne se termine jamais en erreur. */
  load(): Observable<HotelInfo | null> {
    if (this.loaded) {
      return of(this.state());
    }
    if (this.failedAt !== null && Date.now() - this.failedAt < HOTEL_INFO_RETRY_MS) {
      return of(null);
    }
    this.pending ??= this.injector
      .get(HotelSettingsService)
      .get()
      .pipe(
        map((settings) => toHotelInfo(settings)),
        catchError(() => of(null)),
        tap((info) => {
          this.state.set(info);
          this.loaded = info !== null;
          this.failedAt = info === null ? Date.now() : null;
          if (this.isServer) {
            this.transferState.set(INFO_KEY, info);
          }
        }),
        finalize(() => (this.pending = null)),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    return this.pending;
  }
}
