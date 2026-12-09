import { AccommodationCategory } from '../data/accommodation/accommodation.model';

/**
 * Paramètres d'adresse de la page Réservation, partagés par la page et par ses entrées (barre de
 * l'accueil, panneau « Réserver », boutons des fiches). Noms du template : `in`, `out`, `qty`, `ad`,
 * `ch`, `room`, `cat`, plus `step` (étape du parcours).
 *
 * Fonctions pures, testées à part. Les dates sont des chaînes `AAAA-MM-JJ` ; `checkOut` est le jour
 * du départ (exclu), comme dans l'API.
 */

/** Choix proposés dans les listes (template) : chambres 1–4, adultes 1–4, enfants 0–3. */
export const ROOM_CHOICES = [1, 2, 3, 4] as const;
export const ADULT_CHOICES = [1, 2, 3, 4] as const;
export const CHILD_CHOICES = [0, 1, 2, 3] as const;

/** Séjour le plus long accepté par l'API (vérification des disponibilités, devis, demande). */
export const MAX_STAY_NIGHTS = 366;

/** Étapes du parcours ; `stay` (Séjour) n'apparaît pas dans l'adresse. */
export type BookingStep = 'stay' | 'details' | 'review' | 'done';
export const BOOKING_STEPS: readonly BookingStep[] = ['stay', 'details', 'review', 'done'];

/** La recherche : ce que l'adresse transporte (lien partagé, rechargement, retour arrière). */
export interface BookingSearch {
  /** `''` = pas encore choisie. */
  readonly checkIn: string;
  readonly checkOut: string;
  readonly rooms: number;
  readonly adults: number;
  readonly children: number;
  /** Onglet de la liste ; null = tous. */
  readonly category: AccommodationCategory | null;
  /** Slug de l'hébergement choisi ; `''` = aucun. */
  readonly accommodation: string;
}

export const DEFAULT_SEARCH: BookingSearch = {
  checkIn: '',
  checkOut: '',
  rooms: 1,
  adults: 2,
  children: 0,
  category: null,
  accommodation: '',
};

/** Noms des paramètres d'adresse (ceux du template). */
export const BOOKING_PARAMS = {
  checkIn: 'in',
  checkOut: 'out',
  rooms: 'qty',
  adults: 'ad',
  children: 'ch',
  category: 'cat',
  accommodation: 'room',
  step: 'step',
} as const;

const SEARCH_PARAM_NAMES: readonly string[] = Object.entries(BOOKING_PARAMS)
  .filter(([key]) => key !== 'step')
  .map(([, name]) => name);

/** Catégorie dans l'adresse : codes neutres, les mêmes en français et en anglais. */
export const CATEGORY_PARAM: Record<AccommodationCategory, string> = {
  ROOM: 'room',
  STUDIO: 'studio',
};

/** Lecture d'un paramètre (ParamMap.get, URLSearchParams.get…). */
export type ParamReader = (name: string) => string | null;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const SLUG = /^[a-z0-9-]{1,60}$/;

/** Vrai pour une date `AAAA-MM-JJ` qui existe (pas de 2026-02-31). */
export function isIsoDate(value: string | null | undefined): value is string {
  const match = value ? ISO_DATE.exec(value) : null;
  if (!match) {
    return false;
  }
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/** Nombre de nuits entre deux dates `AAAA-MM-JJ` (0 si l'une manque ou si l'ordre est faux). */
export function nightsBetween(checkIn: string, checkOut: string): number {
  if (!isIsoDate(checkIn) || !isIsoDate(checkOut) || checkOut <= checkIn) {
    return 0;
  }
  return Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86_400_000);
}

/**
 * Aujourd'hui à Dakar (`AAAA-MM-JJ`) : le jour qu'utilise l'API pour refuser une arrivée passée,
 * quel que soit le fuseau du visiteur.
 */
export function todayInDakar(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Dakar',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

function integerIn(value: string | null, choices: readonly number[], fallback: number): number {
  if (value === null || !/^\d$/.test(value)) {
    return fallback;
  }
  const number = Number(value);
  return choices.includes(number) ? number : fallback;
}

/** L'adresse porte-t-elle une recherche (au moins un paramètre du séjour) ? */
export function hasSearchParams(read: ParamReader): boolean {
  return SEARCH_PARAM_NAMES.some((name) => read(name) !== null);
}

/**
 * Recherche lue dans l'adresse, nettoyée : date invalide ou passée retirée, départ retiré s'il n'est
 * pas après l'arrivée ou si le séjour dépasse 366 nuits, nombres hors des choix remis par défaut,
 * catégorie inconnue = tous, slug mal formé ignoré (son existence est vérifiée avec la liste).
 */
export function parseSearch(read: ParamReader, today: string): BookingSearch {
  const rawIn = read(BOOKING_PARAMS.checkIn);
  const checkIn = isIsoDate(rawIn) && rawIn >= today ? rawIn : '';
  const rawOut = read(BOOKING_PARAMS.checkOut);
  const checkOut =
    checkIn &&
    isIsoDate(rawOut) &&
    rawOut > checkIn &&
    nightsBetween(checkIn, rawOut) <= MAX_STAY_NIGHTS
      ? rawOut
      : '';
  const rawCategory = read(BOOKING_PARAMS.category);
  const category =
    (Object.keys(CATEGORY_PARAM) as AccommodationCategory[]).find(
      (key) => CATEGORY_PARAM[key] === rawCategory,
    ) ?? null;
  const rawRoom = read(BOOKING_PARAMS.accommodation);
  return {
    checkIn,
    checkOut,
    rooms: integerIn(read(BOOKING_PARAMS.rooms), ROOM_CHOICES, DEFAULT_SEARCH.rooms),
    adults: integerIn(read(BOOKING_PARAMS.adults), ADULT_CHOICES, DEFAULT_SEARCH.adults),
    children: integerIn(read(BOOKING_PARAMS.children), CHILD_CHOICES, DEFAULT_SEARCH.children),
    category,
    accommodation: rawRoom && SLUG.test(rawRoom) ? rawRoom : '',
  };
}

/** Étape demandée par l'adresse (inconnue ou absente : Séjour). */
export function parseStep(read: ParamReader): BookingStep {
  const value = read(BOOKING_PARAMS.step);
  return BOOKING_STEPS.find((step) => step !== 'stay' && step === value) ?? 'stay';
}

/**
 * Paramètres d'adresse d'une recherche (et d'une étape) : seulement ce qui diffère des valeurs par
 * défaut, pour des liens courts. Une recherche par défaut à l'étape Séjour donne une adresse nue.
 */
export function bookingParams(
  search: BookingSearch,
  step: BookingStep = 'stay',
): Record<string, string> {
  const params: Record<string, string> = {};
  if (search.checkIn) {
    params[BOOKING_PARAMS.checkIn] = search.checkIn;
  }
  if (search.checkIn && search.checkOut) {
    params[BOOKING_PARAMS.checkOut] = search.checkOut;
  }
  if (search.rooms !== DEFAULT_SEARCH.rooms) {
    params[BOOKING_PARAMS.rooms] = String(search.rooms);
  }
  if (search.adults !== DEFAULT_SEARCH.adults) {
    params[BOOKING_PARAMS.adults] = String(search.adults);
  }
  if (search.children !== DEFAULT_SEARCH.children) {
    params[BOOKING_PARAMS.children] = String(search.children);
  }
  if (search.category) {
    params[BOOKING_PARAMS.category] = CATEGORY_PARAM[search.category];
  }
  if (search.accommodation) {
    params[BOOKING_PARAMS.accommodation] = search.accommodation;
  }
  if (step !== 'stay') {
    params[BOOKING_PARAMS.step] = step;
  }
  return params;
}

/** Deux recherches identiques ? */
export function sameSearch(a: BookingSearch, b: BookingSearch): boolean {
  return (Object.keys(DEFAULT_SEARCH) as (keyof BookingSearch)[]).every((key) => a[key] === b[key]);
}
