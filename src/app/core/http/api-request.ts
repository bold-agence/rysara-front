import { HttpContext, HttpContextToken, HttpRequest } from '@angular/common/http';

/** Réglages d'une requête vers l'API. */
export interface ApiRequestOptions {
  /**
   * Réponse gardée 60 s par le serveur SSR (et resservie si l'API tombe). Seulement pour les données
   * publiques qui changent peu : hébergements, icônes, services, paramètres.
   */
  readonly serverCache: boolean;
}

/** Marque une requête « vers l'API » : son chemin (`/accommodations`) sera complété par l'adresse. */
export const API_REQUEST = new HttpContextToken<ApiRequestOptions | null>(() => null);

/** Contexte à passer à HttpClient pour une requête vers l'API. */
export function apiContext(options: Partial<ApiRequestOptions> = {}): HttpContext {
  return new HttpContext().set(API_REQUEST, { serverCache: false, ...options });
}

export function apiRequestOptions(request: HttpRequest<unknown>): ApiRequestOptions | null {
  return request.context.get(API_REQUEST);
}

/** Adresse complète : `http://localhost:3000/api` + `/accommodations`. */
export function joinApiUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}
