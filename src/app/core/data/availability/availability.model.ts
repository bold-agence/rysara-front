/** Séjour demandé : `checkIn` = 1re nuit (incluse), `checkOut` = jour du départ (exclu), `AAAA-MM-JJ`. */
export interface StayQuery {
  readonly checkIn: string;
  readonly checkOut: string;
}

/** Disponibilité d'un hébergement en ligne pour un séjour (GET /api/availability). */
export interface StayAvailability {
  readonly slug: string;
  /** Au moins une chambre libre chaque nuit du séjour. */
  readonly available: boolean;
  /** Chambres libres sur tout le séjour (la nuit la plus chargée). */
  readonly freeRooms: number;
  /** Information (studio : 7) ; un séjour plus court n'est pas refusé ici. */
  readonly minimumNights: number;
}
