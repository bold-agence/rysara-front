import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { apiContext } from '../../http/api-request';
import { Extra } from './extra.model';

/** Services de l'hôtel en ligne, dans l'ordre d'affichage. */
@Injectable({ providedIn: 'root' })
export class ExtraService {
  private readonly http = inject(HttpClient);

  list(): Observable<Extra[]> {
    return this.http.get<Extra[]>('/extras', { context: apiContext({ serverCache: true }) });
  }
}
