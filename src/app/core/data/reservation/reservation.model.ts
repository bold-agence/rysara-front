import { StayAmounts } from '../availability/availability.model';
import { BillingMode } from '../extra/extra.model';
import { Language, LocalizedText } from '../localized-text.model';

/**
 * Un service coché tel qu'il est envoyé à l'API : son code seul, ou, pour un service facturé par
 * jour (PER_DAY), `{ code, days }` avec de 1 au nombre de nuits du séjour (au-delà : 400 TOO_LARGE
 * sur `extras.N.days`).
 */
export type ExtraChoice = string | { readonly code: string; readonly days: number };

/** Statut d'une réservation (une demande du site est toujours PENDING à sa création). */
export type ReservationStatus = 'PENDING' | 'CONFIRMED' | 'DECLINED' | 'CANCELLED';

/**
 * Le séjour demandé : tout le corps du devis (POST /api/reservations/quote), et la première partie
 * de la demande. Tout autre champ envoyé au devis est refusé (400 UNKNOWN_FIELD).
 */
export interface ReservationStay {
  /** Slug de l'hébergement en ligne. */
  readonly accommodation: string;
  readonly checkIn: string;
  readonly checkOut: string;
  /** 1 par défaut. */
  readonly roomCount?: number;
  readonly adults: number;
  /** 0 par défaut. */
  readonly children?: number;
  /** Services cochés, chacun une fois (code seul, ou code et jours pour un service par jour). */
  readonly extras?: readonly ExtraChoice[];
}

/**
 * Demande de réservation envoyée par le site (POST /api/reservations). Pas de montant : il est
 * toujours calculé par l'API.
 */
export interface ReservationRequest extends ReservationStay {
  readonly firstName: string;
  readonly lastName: string;
  readonly email: string;
  readonly phone: string;
  readonly country?: string | null;
  /** Langue de la page : celle des e-mails envoyés au client. */
  readonly language?: Language;
  readonly arrivalTime?: string | null;
  readonly message?: string | null;
  /** Champ piège invisible du formulaire (rempli = robot). */
  readonly website?: string;
}

/** Une ligne de service d'un devis ou d'une demande, au prix du jour. */
export interface StayExtraLine {
  readonly code: string;
  readonly name: LocalizedText;
  readonly billing: BillingMode;
  /** null = sur demande. */
  readonly unitPrice: number | null;
  /** Nombre d'unités : 1 (forfait), les nuits, ou les jours envoyés ; null = jours non envoyés. */
  readonly quantity: number | null;
  /** null = sans montant (sur demande, ou jours inconnus). */
  readonly amount: number | null;
}

/**
 * Le séjour chiffré par l'API (réponse du devis, cœur de la réponse d'une demande). Le site affiche
 * ces montants tels quels, sans rien recalculer.
 */
export interface StayQuote extends StayAmounts {
  readonly accommodation: string;
  readonly checkIn: string;
  readonly checkOut: string;
  readonly nights: number;
  readonly roomCount: number;
  /** Hébergement + services chiffrés, en FCFA ; null = sur devis. */
  readonly amount: number | null;
  /**
   * Total des services chiffrés, en FCFA (calculé par l'API). Facultatif : tant que l'API ne le
   * renvoie pas, le détail « Hébergement … · Services … » n'est pas affiché.
   */
  readonly extrasAmount?: number | null;
  readonly extras: readonly StayExtraLine[];
}

/** Réponse à une demande de réservation (201) : le devis, plus la référence et le statut. */
export interface ReservationResult extends StayQuote {
  /** Référence `RY-0001` ; null seulement quand le champ piège est rempli. */
  readonly reference: string | null;
  readonly status: ReservationStatus;
}
