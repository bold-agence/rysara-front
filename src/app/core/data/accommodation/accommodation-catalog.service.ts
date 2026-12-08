import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay, tap } from 'rxjs';
import { AccommodationService } from './accommodation.service';
import { Accommodation } from './accommodation.model';

/** Durée pendant laquelle la liste est gardée dans le navigateur (même délai que le cache serveur). */
export const CATALOG_TTL_MS = 60_000;

/**
 * Hébergements en ligne, partagés par les pages et le panneau de réservation (un seul appel pour
 * l'accueil, Nos hébergements, la fiche et le panneau).
 *
 * Règle « masqué = absent partout » : tout ce qui affiche des hébergements part de cette liste, qui
 * ne contient que les hébergements en ligne. Dans le navigateur, elle est redemandée après 60 s ; sur
 * le serveur, le service vit le temps d'un rendu (et l'API est mise en cache 60 s, ServerApiCache).
 * Une erreur n'est pas gardée : l'appel suivant redemande la liste.
 */
@Injectable({ providedIn: 'root' })
export class AccommodationCatalogService {
  private readonly api = inject(AccommodationService);
  private cached: { readonly at: number; readonly list: Observable<Accommodation[]> } | null = null;

  online(): Observable<Accommodation[]> {
    const cached = this.cached;
    if (cached && Date.now() - cached.at < CATALOG_TTL_MS) {
      return cached.list;
    }
    const list = this.api
      .list()
      .pipe(
        tap({ error: () => (this.cached = null) }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    this.cached = { at: Date.now(), list };
    return list;
  }
}
