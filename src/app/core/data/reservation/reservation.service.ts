import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { apiContext } from '../../http/api-request';
import { ReservationRequest, ReservationResult } from './reservation.model';

/**
 * Demandes de réservation. L'API limite à 3 envois par minute et 10 par heure (429
 * TOO_MANY_REQUESTS). Erreurs possibles : ACCOMMODATION_NOT_FOUND, NOT_ENOUGH_ROOMS, VALIDATION_FAILED.
 */
@Injectable({ providedIn: 'root' })
export class ReservationService {
  private readonly http = inject(HttpClient);

  request(reservation: ReservationRequest): Observable<ReservationResult> {
    return this.http.post<ReservationResult>('/reservations', reservation, {
      context: apiContext(),
    });
  }
}
