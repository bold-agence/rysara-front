import { LocalizedText } from '../localized-text.model';
import { AccommodationCategory } from './accommodation.model';

/**
 * Textes affichés par le template mais absents de l'API (décision validée) : rangés ici par slug et par
 * catégorie, en attendant un champ `teaser` dans l'API.
 *
 * - Un hébergement sans texte court (nouveau slug) affiche son `intro` à la place.
 * - Les caractéristiques fixes ne dépendent que de la catégorie : elles valent pour tout nouvel
 *   hébergement de la même catégorie.
 */

/** Texte court des cartes de la page Nos hébergements (template), par slug. */
export const ACCOMMODATION_TEASERS: Readonly<Record<string, LocalizedText>> = {
  'chambre-standard': {
    fr: 'Chaleureuse et fonctionnelle, aux tons boisés, avec bureau et coin salon.',
    en: 'Warm and functional, in woody tones, with a desk and seating area.',
  },
  'chambre-superieure': {
    fr: 'Lumineuse et raffinée, avec balcon, dressing et coin salon.',
    en: 'Bright and refined, with balcony, dressing area and lounge.',
  },
  'chambre-deluxe': {
    fr: "Élégante et chaleureuse, avec lit d'appoint pour un enfant.",
    en: 'Elegant and warm, it sleeps a child on an extra bed.',
  },
  'suite-junior': {
    fr: 'La plus spacieuse de nos chambres, avec un vrai coin salon.',
    en: 'Our most spacious room, with a proper lounge area.',
  },
  'studio-ella': {
    fr: 'Spacieux et fonctionnel, pour vivre Dakar comme à la maison.',
    en: 'Spacious and practical, to live Dakar as if at home.',
  },
  'studio-imran': {
    fr: 'Le plus spacieux de nos studios, idéal en famille ou en équipe.',
    en: 'Our most spacious studio, ideal for families or teams.',
  },
  'studio-sheeran': {
    fr: 'Pratique et bien pensé, pour un séjour à plusieurs à Dakar.',
    en: 'Practical and well designed, for a group stay in Dakar.',
  },
  'studio-romy': {
    fr: 'Confortable et bien agencé, pour vivre Dakar à votre rythme.',
    en: 'Comfortable and well laid out, to live Dakar at your own pace.',
  },
};

/** Caractéristiques fixes d'une catégorie (template). */
export interface CategoryFeatures {
  /** Fin de la liste des 6 caractéristiques de la fiche, après la surface et le couchage. */
  readonly facts: readonly LocalizedText[];
  /**
   * Chambre : couchage affiché sur la carte et dans la carte tarif (« Lit King size ») ; studio : null
   * (la carte tarif affiche alors le nombre de chambres, champ `bed` de l'API).
   */
  readonly bedding: LocalizedText | null;
  /** Chambre : 3e caractéristique de la carte (« Douche à l'italienne ») ; studio : null. */
  readonly cardFeature: LocalizedText | null;
}

const WIFI: LocalizedText = { fr: 'Wi-Fi', en: 'Wi-Fi' };

export const CATEGORY_FEATURES: Readonly<Record<AccommodationCategory, CategoryFeatures>> = {
  ROOM: {
    facts: [
      { fr: "Douche à l'italienne", en: 'Walk-in shower' },
      { fr: 'TV + VOD', en: 'TV + VOD' },
      WIFI,
    ],
    bedding: { fr: 'Lit King size', en: 'King-size bed' },
    cardFeature: { fr: "Douche à l'italienne", en: 'Walk-in shower' },
  },
  STUDIO: {
    facts: [
      { fr: 'Cuisine équipée', en: 'Equipped kitchen' },
      { fr: 'Ménage quotidien', en: 'Daily cleaning' },
      { fr: 'TV câblée', en: 'Cable TV' },
      WIFI,
    ],
    bedding: null,
    cardFeature: null,
  },
};
