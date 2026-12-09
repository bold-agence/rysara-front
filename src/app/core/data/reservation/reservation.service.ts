import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { apiContext } from '../../http/api-request';
import {
  ReservationRequest,
  ReservationResult,
  ReservationStay,
  StayQuote,
} from './reservation.model';

/**
 * Devis et demandes de réservation. Erreurs possibles (les deux routes) : ACCOMMODATION_NOT_FOUND,
 * NOT_ENOUGH_ROOMS (avec les nuits en cause), VALIDATION_FAILED (codes par champ), TOO_MANY_REQUESTS.
 * Limites de l'API par adresse IP : devis 60 par minute et 600 par heure ; demande 3 par minute et
 * 10 par heure.
 */
@Injectable({ providedIn: 'root' })
export class ReservationService {
  private readonly http = inject(HttpClient);

  /** Le séjour chiffré, sans rien enregistrer (200). Jamais gardé en cache par le serveur. */
  quote(stay: ReservationStay): Observable<StayQuote> {
    return this.http.post<StayQuote>('/reservations/quote', stay, { context: apiContext() });
  }

  request(reservation: ReservationRequest): Observable<ReservationResult> {
    return this.http.post<ReservationResult>('/reservations', reservation, {
      context: apiContext(),
    });
  }
}
