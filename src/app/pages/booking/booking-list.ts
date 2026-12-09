import {
  Accommodation,
  AccommodationCategory,
} from '../../core/data/accommodation/accommodation.model';
import { StayAvailability } from '../../core/data/availability/availability.model';

/**
 * Liste des hébergements de l'étape Séjour (rysara.js : renderRooms), en fonctions pures :
 * capacité, disponibilités, onglets, tri, pagination et état « aucun résultat ».
 *
 * Écarts voulus avec le template :
 * - capacité × chambres, comme l'API : 4 adultes tiennent dans 2 chambres de 2 adultes ;
 * - le stock n'est pas public : le nombre de chambres est borné par les chambres libres, connues
 *   une fois les dates choisies (`freeRooms`). Sans dates, seul le studio (une seule unité, comme
 *   `stock:1` dans le template) est masqué dès que plus d'une chambre est demandée.
 */

/** Un studio est un logement unique : on ne peut pas en réserver plusieurs. */
export const STUDIO_UNITS = 1;

/** Hébergements par page (template). */
export const ROOMS_PER_PAGE = 4;

/** Tri de la liste : valeurs du template (`reco`, `asc`, `desc`, `m2`). */
export type BookingSort = 'reco' | 'asc' | 'desc' | 'm2';
export const BOOKING_SORTS: readonly BookingSort[] = ['reco', 'asc', 'desc', 'm2'];

/** Tri par prix : possible seulement avec des dates (le prix du séjour vient de l'API). */
export const PRICE_SORTS: readonly BookingSort[] = ['asc', 'desc'];

/** « Plus que n chambres » : chambres seulement, à partir de ce nombre de chambres libres. */
export const FEW_ROOMS_LEFT = 2;

/** Pourquoi la liste est vide, pour proposer la correction la plus utile. */
export type EmptyReason = 'category' | 'capacity' | 'full';

export interface RoomListInput {
  /** Hébergements en ligne, dans l'ordre d'affichage. */
  readonly accommodations: readonly Accommodation[];
  /** Disponibilités du séjour, par slug ; null sans dates (ou avant la première réponse). */
  readonly availability: ReadonlyMap<string, StayAvailability> | null;
  readonly rooms: number;
  readonly adults: number;
  readonly children: number;
  readonly category: AccommodationCategory | null;
  readonly sort: BookingSort;
  /** Page voulue (1 = la première) ; ramenée dans les bornes. */
  readonly page: number;
}

export interface RoomListResult {
  /** Hébergements qui conviennent (capacité et disponibilités), toutes catégories. */
  readonly eligible: readonly Accommodation[];
  /** Nombre d'hébergements qui conviennent : tous, et par catégorie. */
  readonly counts: Readonly<Record<'all' | AccommodationCategory, number>>;
  /** Hébergements masqués : trop petits, ou sans assez de chambres libres à ces dates. */
  readonly tooSmall: number;
  readonly unavailable: number;
  /** Liste de l'onglet, triée. */
  readonly visible: readonly Accommodation[];
  readonly pageCount: number;
  readonly page: number;
  /** Index (dans `visible`) du premier hébergement de la page. */
  readonly start: number;
  readonly pageItems: readonly Accommodation[];
  /** null si la liste de l'onglet n'est pas vide. */
  readonly empty: EmptyReason | null;
}

/** L'hébergement accueille-t-il ces invités dans ce nombre de chambres (règle de l'API) ? */
export function fitsGuests(
  accommodation: Accommodation,
  rooms: number,
  adults: number,
  children: number,
): boolean {
  return adults <= accommodation.maxAdults * rooms && children <= accommodation.maxChildren * rooms;
}

/**
 * Assez de chambres libres ? Sans disponibilités (pas de dates), oui, sauf pour un studio demandé en
 * plus d'un exemplaire. Un hébergement absent de la réponse (masqué entre-temps) ne l'est pas.
 * `freeRooms` plutôt que `available` : juste même si la réponse affichée date d'un autre nombre de
 * chambres (pendant son rechargement).
 */
export function hasFreeRooms(
  accommodation: Accommodation,
  availability: ReadonlyMap<string, StayAvailability> | null,
  rooms: number,
): boolean {
  if (!availability) {
    return accommodation.category !== 'STUDIO' || rooms <= STUDIO_UNITS;
  }
  const entry = availability.get(accommodation.slug);
  return !!entry && entry.freeRooms >= rooms;
}

/** « Plus que n chambres à ces dates » : nombre affiché, ou null. */
export function roomsLeft(
  accommodation: Accommodation,
  availability: ReadonlyMap<string, StayAvailability> | null,
): number | null {
  const entry = availability?.get(accommodation.slug);
  if (!entry || accommodation.category !== 'ROOM') {
    return null;
  }
  return entry.freeRooms >= 1 && entry.freeRooms <= FEW_ROOMS_LEFT ? entry.freeRooms : null;
}

function compare(
  a: Accommodation,
  b: Accommodation,
  input: RoomListInput,
  order: ReadonlyMap<string, number>,
): number {
  const byOrder = (order.get(a.slug) ?? 0) - (order.get(b.slug) ?? 0);
  if (input.sort === 'm2') {
    return b.surfaceArea - a.surfaceArea || byOrder;
  }
  if ((input.sort === 'asc' || input.sort === 'desc') && input.availability) {
    // Montants de l'API ; un hébergement sur devis (sans montant) va toujours à la fin.
    const amountA = input.availability.get(a.slug)?.accommodationAmount ?? null;
    const amountB = input.availability.get(b.slug)?.accommodationAmount ?? null;
    if (amountA === null || amountB === null) {
      return (amountA === null ? 1 : 0) - (amountB === null ? 1 : 0) || byOrder;
    }
    return (input.sort === 'asc' ? amountA - amountB : amountB - amountA) || byOrder;
  }
  return byOrder;
}

/** La liste de l'étape Séjour. */
export function buildRoomList(input: RoomListInput): RoomListResult {
  const { accommodations, availability, rooms, adults, children } = input;
  let tooSmall = 0;
  let unavailable = 0;
  const eligible: Accommodation[] = [];
  for (const accommodation of accommodations) {
    if (!fitsGuests(accommodation, rooms, adults, children)) {
      tooSmall++;
    } else if (!hasFreeRooms(accommodation, availability, rooms)) {
      unavailable++;
    } else {
      eligible.push(accommodation);
    }
  }
  const counts = {
    all: eligible.length,
    ROOM: eligible.filter((item) => item.category === 'ROOM').length,
    STUDIO: eligible.filter((item) => item.category === 'STUDIO').length,
  };
  const order = new Map(accommodations.map((item, index) => [item.slug, index]));
  const visible = eligible
    .filter((item) => !input.category || item.category === input.category)
    .sort((a, b) => compare(a, b, input, order));
  const pageCount = Math.max(1, Math.ceil(visible.length / ROOMS_PER_PAGE));
  const page = Math.min(Math.max(1, Math.floor(input.page) || 1), pageCount);
  const start = (page - 1) * ROOMS_PER_PAGE;
  let empty: EmptyReason | null = null;
  if (!visible.length) {
    empty = eligible.length
      ? 'category'
      : accommodations.length && tooSmall === accommodations.length
        ? 'capacity'
        : 'full';
  }
  return {
    eligible,
    counts,
    tooSmall,
    unavailable,
    visible,
    pageCount,
    page,
    start,
    pageItems: visible.slice(start, start + ROOMS_PER_PAGE),
    empty,
  };
}

/** Page de la liste qui contient cet hébergement (1 s'il n'y est pas). */
export function pageOf(visible: readonly Accommodation[], slug: string): number {
  const index = visible.findIndex((item) => item.slug === slug);
  return index < 0 ? 1 : Math.floor(index / ROOMS_PER_PAGE) + 1;
}
