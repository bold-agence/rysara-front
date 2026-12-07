import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { apiContext } from '../../http/api-request';
import { ContactMessage, MessageReceipt } from './message.model';

/** Messages du formulaire « Contact ». L'API limite à 3 envois par minute et 10 par heure. */
@Injectable({ providedIn: 'root' })
export class MessageService {
  private readonly http = inject(HttpClient);

  send(message: ContactMessage): Observable<MessageReceipt> {
    return this.http.post<MessageReceipt>('/messages', message, { context: apiContext() });
  }
}
