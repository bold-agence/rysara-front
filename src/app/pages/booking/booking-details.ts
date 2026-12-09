/**
 * Coordonnées de l'étape Coordonnées (rysara.js : check(3)), en fonctions pures : champs, longueurs
 * et contrôles faits avant d'aller à la vérification. L'API refait tous les contrôles à l'envoi.
 */

/** Ce que le visiteur saisit ; jamais gardé dans le navigateur (ni sessionStorage ni localStorage). */
export interface GuestDetails {
  readonly firstName: string;
  readonly lastName: string;
  readonly email: string;
  readonly phone: string;
  readonly country: string;
  /** Valeur française de la liste (envoyée telle quelle), `''` = non précisée. */
  readonly arrivalTime: string;
  readonly message: string;
}

export type GuestField = keyof GuestDetails;

export const EMPTY_DETAILS: GuestDetails = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  country: '',
  arrivalTime: '',
  message: '',
};

/** Champs du formulaire, dans l'ordre de la page (le premier en erreur reçoit le focus). */
export const GUEST_FIELDS: readonly GuestField[] = [
  'firstName',
  'lastName',
  'email',
  'phone',
  'country',
  'arrivalTime',
  'message',
];

/** Champs obligatoires (template et API). */
export const REQUIRED_FIELDS: readonly GuestField[] = ['firstName', 'lastName', 'email', 'phone'];

/** Longueurs maximales de l'API (CreateReservationRequestDto). */
export const FIELD_MAX_LENGTH: Readonly<Record<GuestField, number>> = {
  firstName: 100,
  lastName: 100,
  email: 254,
  phone: 30,
  country: 100,
  arrivalTime: 50,
  message: 2000,
};

/** Adresse e-mail : contrôle du template (l'API vérifie la forme exacte). */
const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;
/** Téléphone : motif de l'API (chiffres, espaces, points, tirets, « + » au début). */
const PHONE_PATTERN = /^\+?[0-9][0-9 .-]{5,}$/;

/**
 * Heures d'arrivée du template. La valeur envoyée est toujours le texte français (choix validé :
 * l'hôtel lit la même chose quelle que soit la langue de la page) ; seul le libellé est traduit.
 */
export const ARRIVAL_TIMES: readonly { readonly value: string; readonly label: () => string }[] = [
  { value: 'Avant 12 h', label: () => $localize`:@@booking.arrival.before12:Avant 12 h` },
  { value: '12 h – 15 h', label: () => $localize`:@@booking.arrival.12to15:12 h – 15 h` },
  { value: '15 h – 18 h', label: () => $localize`:@@booking.arrival.15to18:15 h – 18 h` },
  { value: '18 h – 21 h', label: () => $localize`:@@booking.arrival.18to21:18 h – 21 h` },
  { value: 'Après 21 h', label: () => $localize`:@@booking.arrival.after21:Après 21 h` },
];

/** Problème d'un champ, avec les codes de l'API (mêmes textes que ses erreurs par champ). */
export type DetailsProblem = 'REQUIRED' | 'INVALID_EMAIL' | 'INVALID_PHONE';

/** Problèmes des coordonnées, par champ (vide = tout est bon). Espaces de début et de fin ignorés. */
export function detailsProblems(
  details: GuestDetails,
): Partial<Record<GuestField, DetailsProblem>> {
  const problems: Partial<Record<GuestField, DetailsProblem>> = {};
  for (const field of REQUIRED_FIELDS) {
    if (!details[field].trim()) {
      problems[field] = 'REQUIRED';
    }
  }
  if (!problems.email && !EMAIL_PATTERN.test(details.email.trim())) {
    problems.email = 'INVALID_EMAIL';
  }
  if (!problems.phone && !PHONE_PATTERN.test(details.phone.trim())) {
    problems.phone = 'INVALID_PHONE';
  }
  return problems;
}

/** Premier champ en erreur dans l'ordre de la page, ou null. */
export function firstField(fields: Partial<Record<GuestField, unknown>>): GuestField | null {
  return GUEST_FIELDS.find((field) => fields[field] !== undefined) ?? null;
}

/** Texte facultatif : null s'il est vide (l'API enregistre alors « non précisé »). */
export function optionalText(value: string): string | null {
  const text = value.trim();
  return text ? text : null;
}

/** Le champ de l'API est-il une coordonnée (sinon il touche au séjour) ? */
export function isGuestField(field: string): field is GuestField {
  return (GUEST_FIELDS as readonly string[]).includes(field);
}
