import { PLATFORM_ID, inject } from '@angular/core';
import { isPlatformServer } from '@angular/common';
import { ResolveFn } from '@angular/router';
import { of } from 'rxjs';
import { HotelInfo } from './hotel-info';
import { HotelInfoStore } from './hotel-info.store';

/**
 * Route racine : coordonnées de l'hôtel. Le serveur les attend (elles sont dans le HTML envoyé et
 * dans les données structurées) ; le navigateur ne retarde jamais un changement de page : il les a
 * déjà (reprises du serveur) ou les redemande en arrière-plan.
 */
export const hotelInfoResolver: ResolveFn<HotelInfo | null> = () => {
  const store = inject(HotelInfoStore);
  if (isPlatformServer(inject(PLATFORM_ID))) {
    return store.load();
  }
  store.refresh();
  return of(store.info());
};
