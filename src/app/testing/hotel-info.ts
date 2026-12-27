import { Provider, signal } from '@angular/core';
import { of } from 'rxjs';
import { HotelInfo, toHotelInfo } from '../core/data/settings/hotel-info';
import { HotelInfoStore } from '../core/data/settings/hotel-info.store';

/**
 * Tests unitaires seulement : coordonnées inventées (domaine réservé example.com, numéros fictifs),
 * au format de GET /api/settings.
 */
export const TEST_HOTEL_SETTINGS = {
  name: 'Hôtel Essai',
  address: '1, Rue de l’Essai, Quartier Test, Ville Test',
  phone: '+221 30 123 45 67',
  whatsapp: '+221 70 123 45 68',
  email: 'contact@example.com',
  checkInTime: '14:30',
  checkOutTime: '11:00',
} as const;

export const TEST_HOTEL_INFO: HotelInfo = toHotelInfo(TEST_HOTEL_SETTINGS)!;

/** Remplace HotelInfoStore : `info` fixé (null = API sans réponse). */
export function provideHotelInfo(info: HotelInfo | null = TEST_HOTEL_INFO): Provider {
  const state = signal(info);
  return {
    provide: HotelInfoStore,
    useValue: { info: state.asReadonly(), load: () => of(info), refresh: () => undefined },
  };
}
