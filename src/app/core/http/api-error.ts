import { HttpErrorResponse } from '@angular/common/http';
import { ApiErrorCode, isApiErrorCode } from './error-codes';

/** Nuit refusée par un contrôle des disponibilités (409 NOT_ENOUGH_ROOMS). */
export interface ApiConflict {
  readonly accommodationId: number;
  readonly night: string;
  readonly requested: number;
  readonly available?: number;
}

/**
 * Erreur d'un appel à l'API, telle que le site l'utilise : statut, code stable, codes par champ et
 * nuits en cause. Le message anglais de l'API n'est pas gardé : il n'est jamais affiché (les textes
 * viennent de api-error-messages.ts, en français et en anglais).
 */
export class ApiError extends Error {
  constructor(
    /** Statut HTTP ; 0 si l'API n'a pas répondu. */
    readonly status: number,
    /** Code connu du site, ou UNKNOWN (le code reçu est alors dans `receivedCode`). */
    readonly code: ApiErrorCode,
    /** Un code par champ (`{ email: 'INVALID_EMAIL' }`), tels que reçus. */
    readonly fieldErrors: Readonly<Record<string, string>> = {},
    readonly conflicts: readonly ApiConflict[] = [],
    /** Code envoyé par l'API, même inconnu du site (journaux, débogage). */
    readonly receivedCode: string | null = code,
  ) {
    super(`API error ${status} ${receivedCode ?? code}`);
    this.name = 'ApiError';
  }

  /** L'API n'a pas répondu, est en panne ou refuse pour cause de trop de requêtes. */
  get isUnavailable(): boolean {
    return this.status === 0 || this.status >= 500 || this.status === 429;
  }

  /** Ressource absente (route ou hébergement inconnu, ou masqué). */
  get isNotFound(): boolean {
    return this.status === 404;
  }
}

/** Transforme n'importe quelle erreur d'un appel à l'API en ApiError. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }
  if (!(error instanceof HttpErrorResponse)) {
    return new ApiError(0, 'NO_RESPONSE', {}, [], null);
  }
  if (error.status === 0) {
    return new ApiError(0, 'NO_RESPONSE', {}, [], null);
  }
  const body: Record<string, unknown> =
    typeof error.error === 'object' && error.error !== null ? error.error : {};
  const receivedCode = typeof body['code'] === 'string' ? body['code'] : null;
  return new ApiError(
    error.status,
    isApiErrorCode(receivedCode) ? receivedCode : 'UNKNOWN',
    readFieldErrors(body['errors']),
    Array.isArray(body['conflicts']) ? (body['conflicts'] as ApiConflict[]) : [],
    receivedCode,
  );
}

function readFieldErrors(value: unknown): Record<string, string> {
  if (typeof value !== 'object' || value === null) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );
}
