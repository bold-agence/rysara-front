import { testRoom, testStudio } from '../../../testing/accommodations';
import {
  NARROW_SPACE,
  amenityParts,
  byCategory,
  carouselInfo,
  factsOf,
  formatAmount,
  galleryPhotos,
  gallerySpan,
  guestsText,
  heroPhoto,
  photoAlt,
  shortView,
  startingPrice,
  teaser,
} from './accommodation-display';

describe('accommodation display rules', () => {
  it('gives the starting price: nightly rate of a room, one-week package of a studio', () => {
    expect(startingPrice(testRoom())).toEqual({ amount: 132500, unit: 'night' });
    expect(startingPrice(testStudio())).toEqual({ amount: 540000, unit: 'week' });
    expect(startingPrice(testRoom({ nightlyRate: null }))).toBeNull();
  });

  it('groups thousands like the template', () => {
    expect(formatAmount(1410000, 'fr')).toBe('1 410 000');
    expect(formatAmount(132500, 'fr', NARROW_SPACE)).toBe('132 500');
    expect(formatAmount(132500, 'en', NARROW_SPACE)).toBe('132,500');
    expect(formatAmount(900, 'fr')).toBe('900');
  });

  it('keeps the API order within a category', () => {
    const list = [testStudio(), testRoom({ slug: 'a' }), testRoom({ slug: 'b' })];
    expect(byCategory(list, 'ROOM').map((item) => item.slug)).toEqual(['a', 'b']);
  });

  it('picks the banner photo: first gallery photo for a room, cover for a studio', () => {
    expect(heroPhoto(testRoom())?.path).toBe('/assets/g/test-1.webp');
    expect(heroPhoto(testStudio())?.path).toBe('/assets/test-cover.webp');
    expect(heroPhoto(testRoom({ gallery: [] }))?.path).toBe('/assets/test-cover.webp');
    expect(heroPhoto(testStudio({ cover: null }))?.path).toBe('/assets/g/test-1.webp');
    expect(heroPhoto(testRoom({ gallery: [], cover: null }))).toBeNull();
  });

  it('uses the cover as gallery when there is no other photo', () => {
    expect(galleryPhotos(testRoom()).length).toBe(2);
    expect(galleryPhotos(testRoom({ gallery: [] })).map((photo) => photo.path)).toEqual([
      '/assets/test-cover.webp',
    ]);
    expect(galleryPhotos(testRoom({ gallery: [], cover: null }))).toEqual([]);
  });

  it('lays out the gallery like rysara-store.js (rows of up to 4 after the first 5 photos)', () => {
    const spans = (count: number) =>
      Array.from({ length: count }, (_, index) => gallerySpan(index, count));
    expect(spans(5)).toEqual([null, null, null, null, null]);
    expect(spans(6).slice(5)).toEqual([12]);
    expect(spans(7).slice(5)).toEqual([6, 6]);
    expect(spans(8).slice(5)).toEqual([4, 4, 4]);
    expect(spans(10).slice(5)).toEqual([3, 3, 3, 3, 12]);
  });

  it('takes the alternative text of the page language, or the fallback', () => {
    const [withAlt, withoutAlt] = testRoom().gallery;
    expect(photoAlt(withAlt, 'en', 'x')).toBe('Photo 1');
    expect(photoAlt(withoutAlt, 'fr', 'Chambre Test, photo 2')).toBe('Chambre Test, photo 2');
    expect(photoAlt({ path: '/a.webp', alt: { fr: '  ', en: null } }, 'fr', 'Secours')).toBe(
      'Secours',
    );
  });

  it('shows the template teaser of a known slug, otherwise the intro', () => {
    expect(teaser(testRoom({ slug: 'chambre-standard' }), 'fr')).toBe(
      'Chaleureuse et fonctionnelle, aux tons boisés, avec bureau et coin salon.',
    );
    expect(teaser(testRoom(), 'en')).toBe('Room intro.');
  });

  it('writes the guests in the three forms of the template', () => {
    expect(guestsText(testRoom(), 'and')).toBe('2 adultes');
    const family = testRoom({ maxChildren: 1 });
    expect(guestsText(family, 'and')).toBe('2 adultes et 1 enfant');
    expect(guestsText(family, 'card')).toBe('2 adultes et 1 enfant');
    expect(guestsText(family, 'comma')).toBe('2 adultes, 1 enfant');
    expect(guestsText(testRoom({ maxAdults: 1, maxChildren: 2 }), 'comma')).toBe(
      '1 adulte, 2 enfants',
    );
  });

  it('writes the carousel line: guests for a room, bedrooms for a studio', () => {
    expect(carouselInfo(testRoom({ maxChildren: 1 }), 'fr')).toBe('20 m² · 2 adultes, 1 enfant');
    expect(carouselInfo(testStudio(), 'en')).toBe('58 m² · 2 bedrooms');
  });

  it('shortens the view for the price card, or keeps an unusual text as is', () => {
    expect(shortView('Vue sur le jardin', 'fr')).toBe('Le jardin');
    expect(shortView('Vue mer', 'fr')).toBe('Mer');
    expect(shortView('City view', 'en')).toBe('City');
    expect(shortView('Patio privé', 'fr')).toBe('Patio privé');
  });

  it('lists the 6 facts of a room and of a studio', () => {
    expect(factsOf(testRoom(), 'fr')).toEqual([
      '20 m²',
      '1 lit King size',
      'Vue sur le jardin',
      "Douche à l'italienne",
      'TV + VOD',
      'Wi-Fi',
    ]);
    expect(factsOf(testStudio(), 'en')).toEqual([
      '58 m²',
      '2 bedrooms',
      'Equipped kitchen',
      'Daily cleaning',
      'Cable TV',
      'Wi-Fi',
    ]);
  });

  it('splits an amenity into title and detail like rysara-store.js', () => {
    expect(amenityParts('Cuisine tout équipée : four, réfrigérateur')).toEqual({
      title: 'Cuisine tout équipée',
      detail: 'Four, réfrigérateur',
    });
    expect(amenityParts('Daily cleaning, towels and sheets changed')).toEqual({
      title: 'Daily cleaning',
      detail: 'Towels and sheets changed',
    });
    expect(amenityParts('Climatisation, dressing, minibar')).toEqual({
      title: 'Climatisation, dressing, minibar',
      detail: '',
    });
  });
});
