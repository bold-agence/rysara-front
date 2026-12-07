/**
 * Codes d'erreur de l'API que le site public peut recevoir. Source : docs/error-codes.md de
 * rysara-api (routes publiques : hébergements, icônes, services, paramètres, disponibilités,
 * demandes de réservation, messages). Un code ajouté ici doit avoir son texte FR et EN dans
 * api-error-messages.ts (vérifié par un test).
 */

/** Codes généraux et métier (`code` de la réponse), plus deux codes propres au site. */
export const API_ERROR_CODES = [
  // Généraux
  'BAD_REQUEST',
  'VALIDATION_FAILED',
  'NOT_FOUND',
  'PAYLOAD_TOO_LARGE',
  'TOO_MANY_REQUESTS',
  'INTERNAL_ERROR',
  'HTTP_ERROR',
  // Métier
  'ACCOMMODATION_NOT_FOUND',
  'NOT_ENOUGH_ROOMS',
  // Propres au site : aucune réponse (réseau, API arrêtée, délai dépassé), code inconnu
  'NO_RESPONSE',
  'UNKNOWN',
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

/** Codes par champ (`errors` d'une réponse VALIDATION_FAILED). */
export const FIELD_ERROR_CODES = [
  'REQUIRED',
  'MUST_BE_STRING',
  'MUST_BE_ARRAY',
  'MUST_BE_INTEGER',
  'TOO_SMALL',
  'TOO_LARGE',
  'TOO_LONG',
  'TOO_MANY_ITEMS',
  'INVALID_EMAIL',
  'INVALID_PHONE',
  'INVALID_VALUE',
  'UNKNOWN_FIELD',
  'INVALID_DATE',
  'PAST_DATE',
  'INVALID_RANGE',
  'PERIOD_TOO_LONG',
  'ABOVE_STOCK',
  'TOO_MANY_GUESTS',
  'UNKNOWN_EXTRA',
] as const;

export type FieldErrorCode = (typeof FIELD_ERROR_CODES)[number];

export function isApiErrorCode(value: unknown): value is ApiErrorCode {
  return typeof value === 'string' && (API_ERROR_CODES as readonly string[]).includes(value);
}

export function isFieldErrorCode(value: unknown): value is FieldErrorCode {
  return typeof value === 'string' && (FIELD_ERROR_CODES as readonly string[]).includes(value);
}
