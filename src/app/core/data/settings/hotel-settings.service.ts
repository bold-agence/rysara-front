import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { apiContext } from '../../http/api-request';
import { HotelSettings } from './hotel-settings.model';

/** Paramètres publics de l'hôtel. */
@Injectable({ providedIn: 'root' })
export class HotelSettingsService {
  private readonly http = inject(HttpClient);

  get(): Observable<HotelSettings> {
    return this.http.get<HotelSettings>('/settings', {
      context: apiContext({ serverCache: true }),
    });
  }
}
