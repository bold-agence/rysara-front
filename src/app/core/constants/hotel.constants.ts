import { HotelInfo } from '../data/settings/hotel-info';

/**
 * Ce que l'API ne fournit pas : lien Google Maps, réseaux sociaux, position et classement. Les
 * coordonnées (adresse, téléphone, WhatsApp, e-mail) et les horaires viennent de GET /api/settings
 * (HotelInfoStore) : aucune n'est écrite dans le site.
 */
export const HOTEL_MAPS_URL =
  'https://www.google.com/maps/place/Rysara+Hotel/@14.6595708,-17.4370753,15z/data=!4m2!3m1!1s0x0:0x5a0dac1fe2058825';

export interface SocialLink {
  readonly label: string;
  readonly href: string;
}

/** Réseaux sociaux du template, sans WhatsApp (son numéro vient de l'API). */
export const HOTEL_SOCIAL_LINKS: readonly SocialLink[] = [
  { label: 'Instagram', href: 'https://www.instagram.com/rysarahoteldakar/' },
  { label: 'Facebook', href: 'https://www.facebook.com/rysara.dakar' },
  {
    label: 'Tripadvisor',
    href: 'https://www.tripadvisor.fr/Hotel_Review-g293831-d1929302-Reviews-Rysara_Hotel-Dakar_Dakar_Region.html',
  },
];

/** Réseaux sociaux dans l'ordre du template : WhatsApp en dernier, s'il est connu. */
export function socialLinks(hotel: HotelInfo | null): readonly SocialLink[] {
  return hotel?.whatsapp
    ? [...HOTEL_SOCIAL_LINKS, { label: 'WhatsApp', href: hotel.whatsapp.href }]
    : HOTEL_SOCIAL_LINKS;
}

/** Agence qui a réalisé le site (crédit du pied de page). */
export const AGENCY_LINK = { label: 'Bold Agence', href: 'https://bold-agence.com/' } as const;

/** Pays, position et classement, pour les données structurées (schema.org Hotel). */
export const HOTEL_LOCATION = {
  addressCountry: 'SN',
  /** Position du lien Google Maps. */
  latitude: 14.6595708,
  longitude: -17.4370753,
  /** Classement de l'hôtel (« 4 étoiles », titre du template). */
  starRating: 4,
} as const;
