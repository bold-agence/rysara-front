import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { apiContext } from '../../http/api-request';
import { StayAvailability, StayQuery } from './availability.model';

/** Disponibilités pour un séjour. Jamais gardées en cache par le serveur : elles changent vite. */
@Injectable({ providedIn: 'root' })
export class AvailabilityService {
  private readonly http = inject(HttpClient);

  /** Chaque hébergement en ligne, dans l'ordre d'affichage, avec son prix pour `roomCount` chambres. */
  checkStay(stay: StayQuery): Observable<StayAvailability[]> {
    const params: Record<string, string> = { checkIn: stay.checkIn, checkOut: stay.checkOut };
    if (stay.roomCount !== undefined) {
      params['roomCount'] = String(stay.roomCount);
    }
    return this.http.get<StayAvailability[]>('/availability', {
      params,
      context: apiContext(),
    });
  }
}
