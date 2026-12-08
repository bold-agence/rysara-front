import { Accommodation } from '../core/data/accommodation/accommodation.model';

/** Hébergements inventés pour les tests unitaires (même forme que GET /api/accommodations). */
export function testRoom(overrides: Partial<Accommodation> = {}): Accommodation {
  return {
    slug: 'chambre-test',
    category: 'ROOM',
    name: { fr: 'Chambre Test', en: 'Test Room' },
    intro: { fr: 'Intro de la chambre.', en: 'Room intro.' },
    description: { fr: 'Description de la chambre.', en: 'Room description.' },
    view: { fr: 'Vue sur le jardin', en: 'Garden view' },
    bed: { fr: '1 lit King size', en: '1 king-size bed' },
    surfaceArea: 20,
    maxAdults: 2,
    maxChildren: 0,
    minimumNights: 1,
    nightlyRate: 132500,
    packages: null,
    amenities: [],
    cover: { path: '/assets/test-cover.webp', alt: { fr: 'Couverture', en: 'Cover' } },
    gallery: [
      { path: '/assets/g/test-1.webp', alt: { fr: 'Photo 1', en: 'Photo 1' } },
      { path: '/assets/g/test-2.webp', alt: { fr: null, en: null } },
    ],
    ...overrides,
  };
}

export function testStudio(overrides: Partial<Accommodation> = {}): Accommodation {
  return testRoom({
    slug: 'studio-test',
    category: 'STUDIO',
    name: { fr: 'Studio Test', en: 'Studio Test' },
    bed: { fr: '2 chambres', en: '2 bedrooms' },
    surfaceArea: 58,
    maxChildren: 1,
    minimumNights: 7,
    nightlyRate: null,
    packages: { oneWeek: 540000, twoWeeks: 1000000, threeWeeks: 1410000, oneMonth: 1600000 },
    ...overrides,
  });
}
