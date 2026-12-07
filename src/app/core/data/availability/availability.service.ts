import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { apiContext } from '../../http/api-request';
import { StayAvailability, StayQuery } from './availability.model';

/** Disponibilités pour un séjour. Jamais gardées en cache par le serveur : elles changent vite. */
@Injectable({ providedIn: 'root' })
export class AvailabilityService {
  private readonly http = inject(HttpClient);

  checkStay(stay: StayQuery): Observable<StayAvailability[]> {
    return this.http.get<StayAvailability[]>('/availability', {
      params: { checkIn: stay.checkIn, checkOut: stay.checkOut },
      context: apiContext(),
    });
  }
}
