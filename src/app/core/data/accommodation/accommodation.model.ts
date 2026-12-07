import { LocalizedText } from '../localized-text.model';
import { Photo } from '../photo.model';

/** Catégorie : chambre (prix par nuit) ou studio (forfaits, 7 nuits minimum). */
export type AccommodationCategory = 'ROOM' | 'STUDIO';

/** Forfaits d'un studio, en FCFA. */
export interface StayPackages {
  readonly oneWeek: number;
  readonly twoWeeks: number;
  readonly threeWeeks: number;
  readonly oneMonth: number;
}

/** Équipement : libellé et code d'icône (catalogue GET /api/icons). */
export interface Amenity {
  readonly label: LocalizedText;
  readonly icon: string | null;
}

/**
 * Hébergement en ligne (GET /api/accommodations, GET /api/accommodations/:slug).
 * Un hébergement masqué n'est jamais renvoyé : il est absent partout sur le site.
 */
export interface Accommodation {
  readonly slug: string;
  readonly category: AccommodationCategory;
  readonly name: LocalizedText;
  readonly intro: LocalizedText;
  readonly description: LocalizedText;
  readonly view: LocalizedText;
  readonly bed: LocalizedText;
  /** Surface en m². */
  readonly surfaceArea: number;
  readonly maxAdults: number;
  readonly maxChildren: number;
  readonly minimumNights: number;
  /** Chambre : prix d'une nuit en FCFA ; studio : null. */
  readonly nightlyRate: number | null;
  /** Studio : les 4 forfaits ; chambre : null. */
  readonly packages: StayPackages | null;
  readonly amenities: readonly Amenity[];
  /** Photo de couverture, ou à défaut la première. */
  readonly cover: Photo | null;
  /** Les autres photos, dans l'ordre. */
  readonly gallery: readonly Photo[];
}
