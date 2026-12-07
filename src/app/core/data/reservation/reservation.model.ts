import { BillingMode } from '../extra/extra.model';
import { Language, LocalizedText } from '../localized-text.model';

/** Statut d'une réservation (une demande du site est toujours PENDING à sa création). */
export type ReservationStatus = 'PENDING' | 'CONFIRMED' | 'DECLINED' | 'CANCELLED';

/**
 * Demande de réservation envoyée par le site (POST /api/reservations). Pas de montant : il est
 * toujours calculé par l'API.
 */
export interface ReservationRequest {
  /** Slug de l'hébergement en ligne. */
  readonly accommodation: string;
  readonly checkIn: string;
  readonly checkOut: string;
  /** 1 par défaut. */
  readonly roomCount?: number;
  readonly adults: number;
  /** 0 par défaut. */
  readonly children?: number;
  /** Codes des services cochés. */
  readonly extras?: readonly string[];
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

/** Ligne de service d'une demande, au prix du jour. */
export interface ReservationExtra {
  readonly code: string;
  readonly name: LocalizedText;
  readonly billing: BillingMode;
  readonly unitPrice: number | null;
  readonly quantity: number | null;
  readonly amount: number | null;
}

/** Réponse à une demande de réservation (201). */
export interface ReservationResult {
  /** Référence `RY-0001` ; null seulement quand le champ piège est rempli. */
  readonly reference: string | null;
  readonly status: ReservationStatus;
  readonly accommodation: string;
  readonly checkIn: string;
  readonly checkOut: string;
  readonly nights: number;
  readonly roomCount: number;
  /** Montant estimé en FCFA ; null = sur devis. */
  readonly amount: number | null;
  readonly onQuote: boolean;
  readonly minimumNights: number;
  /** Studio de moins de 7 nuits : facturé une semaine. */
  readonly belowMinimumNights: boolean;
  readonly extras: readonly ReservationExtra[];
}
