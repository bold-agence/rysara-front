import { Lang } from '../../i18n/route-paths';
import { Photo } from '../photo.model';
import { ACCOMMODATION_TEASERS, CATEGORY_FEATURES } from './accommodation-texts';
import { Accommodation, AccommodationCategory } from './accommodation.model';

/**
 * Règles d'affichage d'un hébergement, reprises du template (pages statiques, rysara.js et
 * rysara-store.js) : prix « À partir de », photos, invités, vue, équipements. Fonctions pures, testées
 * à part.
 */

/**
 * Identifiants des sections de Nos hébergements (ceux du template) : ancres de la sous-navigation
 * et du fil d'Ariane des fiches.
 */
export const CATEGORY_SECTION_IDS = { ROOM: 'chambres', STUDIO: 'appartements' } as const;

/** Espace fine insécable : avant « FCFA », et entre les milliers dans les textes écrits par rysara.js. */
export const NARROW_SPACE = ' ';

/** Unité du prix « À partir de » : la nuit (chambre) ou la semaine (studio, forfait d'une semaine). */
export type PriceUnit = 'night' | 'week';

export interface StartingPrice {
  readonly amount: number;
  readonly unit: PriceUnit;
}

/** Prix « À partir de » : prix d'une nuit (chambre) ou forfait d'une semaine (studio). */
export function startingPrice(accommodation: Accommodation): StartingPrice | null {
  if (accommodation.nightlyRate !== null) {
    return { amount: accommodation.nightlyRate, unit: 'night' };
  }
  if (accommodation.packages) {
    return { amount: accommodation.packages.oneWeek, unit: 'week' };
  }
  return null;
}

/**
 * Montant en FCFA groupé par milliers, comme le template : « 132 500 » (espace simple dans les pages
 * statiques, espace fine dans les textes de rysara.js : `separator`), « 132,500 » en anglais.
 */
export function formatAmount(value: number, lang: Lang, separator = ' '): string {
  const groups = lang === 'en' ? ',' : separator;
  return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, groups);
}

/** Nom d'une catégorie (sous-navigation, bannière de la fiche, panneau de réservation). */
export function categoryLabel(category: AccommodationCategory): string {
  return category === 'ROOM'
    ? $localize`:@@accommodation.category.rooms:Chambres & Suites`
    : $localize`:@@accommodation.category.apartments:Appartements`;
}

/** Hébergements d'une catégorie, dans l'ordre de l'API (ordre d'affichage du back-office). */
export function byCategory(
  accommodations: readonly Accommodation[],
  category: AccommodationCategory,
): Accommodation[] {
  return accommodations.filter((accommodation) => accommodation.category === category);
}

/**
 * Photo de la bannière d'une fiche (règle du template) : chambre, la 1re photo de la galerie ;
 * studio, la photo de couverture. À défaut, l'autre.
 */
export function heroPhoto(accommodation: Accommodation): Photo | null {
  const firstOfGallery = accommodation.gallery[0] ?? null;
  return accommodation.category === 'ROOM'
    ? (firstOfGallery ?? accommodation.cover)
    : (accommodation.cover ?? firstOfGallery);
}

/** Photos de la galerie d'une fiche : les autres photos, ou la couverture s'il n'y en a pas. */
export function galleryPhotos(accommodation: Accommodation): Photo[] {
  if (accommodation.gallery.length) {
    return [...accommodation.gallery];
  }
  return accommodation.cover ? [accommodation.cover] : [];
}

/**
 * Largeur (sur 12 colonnes) d'une photo de la galerie, comme rysara-store.js : la 1re en grand
 * (classe à part), les 4 suivantes sur 3 colonnes, puis par rangées de 4 au plus qui se partagent la
 * ligne. `null` : largeur par défaut du CSS (3 colonnes).
 */
export function gallerySpan(index: number, count: number): number | null {
  const FIRST_ROWS = 5;
  if (index < FIRST_ROWS) {
    return null;
  }
  const rowStart = FIRST_ROWS + Math.floor((index - FIRST_ROWS) / 4) * 4;
  const inRow = Math.min(4, count - rowStart);
  return 12 / inRow;
}

/** Texte alternatif d'une photo dans la langue de la page, ou le texte de secours. */
export function photoAlt(photo: Photo, lang: Lang, fallback: string): string {
  return photo.alt[lang]?.trim() || fallback;
}

/** Texte court d'une carte : celui du template pour ce slug, sinon l'intro de l'API. */
export function teaser(accommodation: Accommodation, lang: Lang): string {
  return ACCOMMODATION_TEASERS[accommodation.slug]?.[lang] ?? accommodation.intro[lang];
}

/** « 1 adulte », « 2 adultes ». */
export function adults(count: number): string {
  return count === 1
    ? $localize`:@@accommodation.guests.adult:${count}:count: adulte`
    : $localize`:@@accommodation.guests.adults:${count}:count: adultes`;
}

/** « 1 enfant », « 2 enfants ». */
export function children(count: number): string {
  return count === 1
    ? $localize`:@@accommodation.guests.child:${count}:count: enfant`
    : $localize`:@@accommodation.guests.children:${count}:count: enfants`;
}

/**
 * Invités, selon l'endroit (textes du template) :
 * - `and` (carte tarif de la fiche) : « 2 adultes et 1 enfant », « 2 adults and 1 child » ;
 * - `card` (cartes de Nos hébergements) : « 2 adultes et 1 enfant », « 2 adults + 1 child » ;
 * - `comma` (studios, carrousel) : « 2 adultes, 1 enfant ».
 */
export function guestsText(accommodation: Accommodation, style: 'and' | 'card' | 'comma'): string {
  const adultsText = adults(accommodation.maxAdults);
  if (!accommodation.maxChildren) {
    return adultsText;
  }
  const childrenText = children(accommodation.maxChildren);
  switch (style) {
    case 'and':
      return $localize`:@@accommodation.guests.and:${adultsText}:adults: et ${childrenText}:children:`;
    case 'card':
      return $localize`:@@accommodation.guests.card:${adultsText}:adults: et ${childrenText}:children:`;
    case 'comma':
      return `${adultsText}, ${childrenText}`;
  }
}

/** Surface : « 20 m² ». */
export function surfaceText(accommodation: Accommodation): string {
  return `${accommodation.surfaceArea} m²`;
}

/**
 * Ligne d'information du carrousel (rysara.js) : chambre, surface et invités ; studio, surface et
 * nombre de chambres.
 */
export function carouselInfo(accommodation: Accommodation, lang: Lang): string {
  const detail =
    accommodation.category === 'ROOM'
      ? guestsText(accommodation, 'comma')
      : accommodation.bed[lang];
  return `${surfaceText(accommodation)} · ${detail}`;
}

/**
 * Vue en abrégé, pour la carte tarif de la fiche (« Vue : Le jardin ») : la vue de l'API sans
 * « Vue sur » (« Garden view » → « Garden »). Un texte d'une autre forme est affiché tel quel.
 */
export function shortView(view: string, lang: Lang): string {
  const match =
    lang === 'en'
      ? /^(.+?)\s+view$/i.exec(view.trim())
      : /^vue\s+(?:sur\s+)?(.+)$/i.exec(view.trim());
  return match ? capitalize(match[1]) : view;
}

/** Les 6 caractéristiques de la fiche : surface, couchage (ou chambres), vue (chambre), fixes. */
export function factsOf(accommodation: Accommodation, lang: Lang): string[] {
  const features = CATEGORY_FEATURES[accommodation.category];
  const head = [surfaceText(accommodation), accommodation.bed[lang]];
  if (accommodation.category === 'ROOM') {
    head.push(accommodation.view[lang]);
  }
  return [...head, ...features.facts.map((fact) => fact[lang])];
}

/**
 * Équipement en titre et détail, comme rysara-store.js : « Cuisine tout équipée : four, … » donne
 * « Cuisine tout équipée » et « Four, … » ; « Ménage quotidien, changement… » est coupé à la virgule.
 */
export function amenityParts(label: string): { title: string; detail: string } {
  let title = label;
  let detail = '';
  let cut = label.indexOf(':');
  if (cut === -1 && /^(ménage quotidien|daily cleaning),/i.test(label)) {
    cut = label.indexOf(',');
  }
  if (cut > -1) {
    title = label.slice(0, cut).trim();
    detail = capitalize(label.slice(cut + 1).trim());
  }
  return { title, detail };
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
