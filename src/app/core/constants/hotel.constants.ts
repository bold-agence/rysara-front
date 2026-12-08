/**
 * Coordonnées de l'hôtel : la seule source du site (en-tête, menu, panneau, pied de page, pages).
 * Valeurs reprises du template. Elles pourront être lues plus tard dans l'API (/api/settings) sans
 * changer les composants, qui ne lisent que cet objet.
 */
export const HOTEL_CONTACT = {
  name: 'Rysara',
  address: '8, Avenue des Jambaars · Plateau, Dakar',
  phone: { display: '+221 33 822 60 60', href: 'tel:+221338226060' },
  whatsapp: { display: '+221 78 392 45 45', href: 'https://wa.me/221783924545' },
  email: { display: 'info@rysarahotel.sn', href: 'mailto:info@rysarahotel.sn' },
  mapsUrl:
    'https://www.google.com/maps/place/Rysara+Hotel/@14.6595708,-17.4370753,15z/data=!4m2!3m1!1s0x0:0x5a0dac1fe2058825',
} as const;

/** Réseaux sociaux, dans l'ordre du template. */
export const HOTEL_SOCIAL_LINKS = [
  { label: 'Instagram', href: 'https://www.instagram.com/rysarahoteldakar/' },
  { label: 'Facebook', href: 'https://www.facebook.com/rysara.dakar' },
  {
    label: 'Tripadvisor',
    href: 'https://www.tripadvisor.fr/Hotel_Review-g293831-d1929302-Reviews-Rysara_Hotel-Dakar_Dakar_Region.html',
  },
  { label: 'WhatsApp', href: 'https://wa.me/221783924545' },
] as const;

/** Agence qui a réalisé le site (crédit du pied de page). */
export const AGENCY_LINK = { label: 'Bold Agence', href: 'https://bold-agence.com/' } as const;

/** Adresse postale et position, pour les données structurées (schema.org Hotel). */
export const HOTEL_LOCATION = {
  streetAddress: '8, Avenue des Jambaars',
  addressLocality: 'Dakar',
  addressRegion: 'Plateau',
  addressCountry: 'SN',
  /** Position du lien Google Maps. */
  latitude: 14.6595708,
  longitude: -17.4370753,
  /** Classement de l'hôtel (« 4 étoiles », titre du template). */
  starRating: 4,
} as const;
