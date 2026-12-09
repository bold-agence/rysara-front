/** Forfait d'un studio appliqué au séjour (règle de l'API : ≤ 7, 14, 21, 31 nuits). */
export type StayPackage = 'ONE_WEEK' | 'TWO_WEEKS' | 'THREE_WEEKS' | 'ONE_MONTH';

/**
 * Séjour demandé : `checkIn` = 1re nuit (incluse), `checkOut` = jour du départ (exclu), `AAAA-MM-JJ`.
 * `roomCount` : nombre de chambres (1 à 20, 1 par défaut).
 */
export interface StayQuery {
  readonly checkIn: string;
  readonly checkOut: string;
  readonly roomCount?: number;
}

/**
 * Montants d'un séjour calculés par l'API (le site ne calcule aucun prix) : liste des disponibilités,
 * devis et demande.
 */
export interface StayAmounts {
  /** 7 pour un studio, 1 pour une chambre (information : un séjour plus court n'est pas refusé). */
  readonly minimumNights: number;
  /** Studio de moins de 7 nuits : facturé une semaine (« 7 nuits minimum »). */
  readonly belowMinimumNights: boolean;
  /** Forfait du studio ; null pour une chambre, ou au-delà de 31 nuits (sur devis). */
  readonly package: StayPackage | null;
  /** Hébergement sur devis (studio de plus de 31 nuits) : pas de montant. */
  readonly onQuote: boolean;
  /** Hébergement seul, × chambres, en FCFA ; null = sur devis. */
  readonly accommodationAmount: number | null;
}

/** Disponibilité et prix d'un hébergement en ligne pour un séjour (GET /api/availability). */
export interface StayAvailability extends StayAmounts {
  readonly slug: string;
  /** Au moins `roomCount` chambres libres chaque nuit du séjour. */
  readonly available: boolean;
  /** Chambres libres sur tout le séjour (la nuit la plus chargée). */
  readonly freeRooms: number;
}
