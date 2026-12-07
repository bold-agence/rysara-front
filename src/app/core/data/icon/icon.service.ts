import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { apiContext } from '../../http/api-request';
import { Icon } from './icon.model';

/** Catalogue des icônes d'équipement. */
@Injectable({ providedIn: 'root' })
export class IconService {
  private readonly http = inject(HttpClient);

  list(): Observable<Icon[]> {
    return this.http.get<Icon[]>('/icons', { context: apiContext({ serverCache: true }) });
  }
}
