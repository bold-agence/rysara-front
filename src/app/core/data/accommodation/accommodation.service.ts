import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { apiContext } from '../../http/api-request';
import { Accommodation } from './accommodation.model';

/** Hébergements en ligne, dans l'ordre d'affichage. Erreurs : ApiError (ACCOMMODATION_NOT_FOUND…). */
@Injectable({ providedIn: 'root' })
export class AccommodationService {
  private readonly http = inject(HttpClient);

  list(): Observable<Accommodation[]> {
    return this.http.get<Accommodation[]>('/accommodations', {
      context: apiContext({ serverCache: true }),
    });
  }

  /** 404 ACCOMMODATION_NOT_FOUND si le slug est inconnu ou l'hébergement masqué. */
  getBySlug(slug: string): Observable<Accommodation> {
    return this.http.get<Accommodation>(`/accommodations/${encodeURIComponent(slug)}`, {
      context: apiContext({ serverCache: true }),
    });
  }
}
