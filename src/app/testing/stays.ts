import { StayAvailability } from '../core/data/availability/availability.model';
import { StayQuote } from '../core/data/reservation/reservation.model';

/** Disponibilité inventée pour les tests (même forme que GET /api/availability). */
export function testAvailability(
  slug: string,
  overrides: Partial<StayAvailability> = {},
): StayAvailability {
  return {
    slug,
    available: true,
    freeRooms: 4,
    minimumNights: 1,
    belowMinimumNights: false,
    package: null,
    onQuote: false,
    accommodationAmount: 397_500,
    ...overrides,
  };
}

/** Devis inventé pour les tests (même forme que POST /api/reservations/quote). */
export function testQuote(overrides: Partial<StayQuote> = {}): StayQuote {
  return {
    accommodation: 'chambre-test',
    checkIn: '2030-03-12',
    checkOut: '2030-03-15',
    nights: 3,
    roomCount: 1,
    minimumNights: 1,
    belowMinimumNights: false,
    package: null,
    onQuote: false,
    accommodationAmount: 397_500,
    amount: 397_500,
    extras: [],
    ...overrides,
  };
}
