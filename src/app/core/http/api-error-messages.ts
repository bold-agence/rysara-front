import { ApiError } from './api-error';
import { ApiErrorCode, FieldErrorCode, isFieldErrorCode } from './error-codes';

/**
 * Textes affichés pour chaque code d'erreur, en français (source) et en anglais
 * (src/locale/messages.en.json, identifiants `error.*` et `field.*`).
 * Ce sont des fonctions : le texte est lu au moment de l'affichage.
 */
export const API_ERROR_MESSAGES: Record<ApiErrorCode, () => string> = {
  BAD_REQUEST: () =>
    $localize`:@@error.BAD_REQUEST:La demande n'a pas pu être lue. Vérifiez le formulaire et réessayez.`,
  VALIDATION_FAILED: () => $localize`:@@error.VALIDATION_FAILED:Certains champs sont à corriger.`,
  NOT_FOUND: () => $localize`:@@error.NOT_FOUND:L'information demandée est introuvable.`,
  PAYLOAD_TOO_LARGE: () =>
    $localize`:@@error.PAYLOAD_TOO_LARGE:Votre message est trop long. Raccourcissez-le et réessayez.`,
  TOO_MANY_REQUESTS: () =>
    $localize`:@@error.TOO_MANY_REQUESTS:Trop d'envois en peu de temps. Patientez une minute, puis réessayez.`,
  INTERNAL_ERROR: () =>
    $localize`:@@error.INTERNAL_ERROR:Une erreur est survenue de notre côté. Réessayez dans quelques instants.`,
  HTTP_ERROR: () =>
    $localize`:@@error.HTTP_ERROR:La demande n'a pas abouti. Réessayez dans quelques instants.`,
  ACCOMMODATION_NOT_FOUND: () =>
    $localize`:@@error.ACCOMMODATION_NOT_FOUND:Cet hébergement n'est plus proposé.`,
  NOT_ENOUGH_ROOMS: () =>
    $localize`:@@error.NOT_ENOUGH_ROOMS:Il n'y a plus assez de chambres libres sur certaines nuits de votre séjour.`,
  NO_RESPONSE: () =>
    $localize`:@@error.NO_RESPONSE:Le service est momentanément indisponible. Vérifiez votre connexion ou réessayez dans quelques instants.`,
  UNKNOWN: () =>
    $localize`:@@error.UNKNOWN:Une erreur inattendue est survenue. Réessayez, ou contactez-nous par téléphone.`,
};

/** Textes des erreurs par champ, affichés sous le champ concerné. */
export const FIELD_ERROR_MESSAGES: Record<FieldErrorCode, () => string> = {
  REQUIRED: () => $localize`:@@field.REQUIRED:Ce champ est obligatoire.`,
  MUST_BE_STRING: () => $localize`:@@field.MUST_BE_STRING:Saisissez un texte.`,
  MUST_BE_ARRAY: () => $localize`:@@field.MUST_BE_ARRAY:Sélection invalide.`,
  MUST_BE_INTEGER: () => $localize`:@@field.MUST_BE_INTEGER:Saisissez un nombre entier.`,
  TOO_SMALL: () => $localize`:@@field.TOO_SMALL:Valeur trop petite.`,
  TOO_LARGE: () => $localize`:@@field.TOO_LARGE:Valeur trop grande.`,
  TOO_LONG: () => $localize`:@@field.TOO_LONG:Texte trop long.`,
  TOO_MANY_ITEMS: () => $localize`:@@field.TOO_MANY_ITEMS:Trop d'éléments sélectionnés.`,
  INVALID_EMAIL: () => $localize`:@@field.INVALID_EMAIL:Adresse e-mail invalide.`,
  INVALID_PHONE: () =>
    $localize`:@@field.INVALID_PHONE:Numéro de téléphone invalide (chiffres, espaces, points, tirets, « + » au début).`,
  INVALID_VALUE: () => $localize`:@@field.INVALID_VALUE:Valeur invalide.`,
  UNKNOWN_FIELD: () => $localize`:@@field.UNKNOWN_FIELD:Ce champ n'est pas accepté.`,
  INVALID_DATE: () => $localize`:@@field.INVALID_DATE:Date invalide.`,
  PAST_DATE: () => $localize`:@@field.PAST_DATE:Cette date est déjà passée.`,
  INVALID_RANGE: () =>
    $localize`:@@field.INVALID_RANGE:La date de départ doit être après la date d'arrivée.`,
  PERIOD_TOO_LONG: () => $localize`:@@field.PERIOD_TOO_LONG:Séjour trop long (366 nuits au plus).`,
  ABOVE_STOCK: () =>
    $localize`:@@field.ABOVE_STOCK:Nous n'avons pas autant de chambres de ce type.`,
  TOO_MANY_GUESTS: () =>
    $localize`:@@field.TOO_MANY_GUESTS:Trop de personnes pour ce nombre de chambres.`,
  UNKNOWN_EXTRA: () => $localize`:@@field.UNKNOWN_EXTRA:Ce service n'est plus proposé.`,
};

/** Texte d'une erreur de l'API (jamais le message anglais de l'API). */
export function apiErrorMessage(error: ApiError): string {
  return API_ERROR_MESSAGES[error.code]();
}

/** Texte d'une erreur de champ ; un code inconnu du site donne « Valeur invalide. ». */
export function fieldErrorMessage(code: string): string {
  return (
    isFieldErrorCode(code) ? FIELD_ERROR_MESSAGES[code] : FIELD_ERROR_MESSAGES.INVALID_VALUE
  )();
}
