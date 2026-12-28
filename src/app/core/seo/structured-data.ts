import { HOTEL_LOCATION, HOTEL_MAPS_URL, HOTEL_SOCIAL_LINKS } from '../constants/hotel.constants';
import { HotelInfo } from '../data/settings/hotel-info';
import { absolutePath } from '../i18n/route-paths';
import { JsonLd, JsonLdContext } from './seo.model';
import { homeDescription, siteName } from './site-texts';

/** Photo de l'hôtel utilisée pour le partage et les données structurées. */
export const DEFAULT_SEO_IMAGE = '/assets/facade.webp';

/**
 * Adresse postale de l'API : la rue, puis le quartier et la ville (« 8, Avenue des Jambaars »,
 * « Plateau », « Dakar »).
 */
function postalAddress(hotel: HotelInfo): JsonLd {
  return {
    '@type': 'PostalAddress',
    streetAddress: hotel.street,
    ...(hotel.city ? { addressLocality: hotel.city } : {}),
    ...(hotel.district ? { addressRegion: hotel.district } : {}),
    addressCountry: HOTEL_LOCATION.addressCountry,
  };
}

/**
 * L'hôtel (schema.org Hotel), sur la page d'accueil. Téléphone, e-mail, adresse et horaires viennent
 * de l'API ; sans elle, ils sont absents (jamais de valeur écrite dans le site).
 */
export function hotelJsonLd({ siteUrl, lang, hotel }: JsonLdContext): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'Hotel',
    name: siteName(),
    description: homeDescription(),
    url: siteUrl + absolutePath('home', lang),
    image: siteUrl + DEFAULT_SEO_IMAGE,
    ...(hotel
      ? {
          telephone: hotel.phone.href.replace('tel:', ''),
          email: hotel.email.display,
          address: postalAddress(hotel),
          checkinTime: hotel.checkInTime,
          checkoutTime: hotel.checkOutTime,
        }
      : {}),
    geo: {
      '@type': 'GeoCoordinates',
      latitude: HOTEL_LOCATION.latitude,
      longitude: HOTEL_LOCATION.longitude,
    },
    hasMap: HOTEL_MAPS_URL,
    starRating: { '@type': 'Rating', ratingValue: HOTEL_LOCATION.starRating },
    sameAs: HOTEL_SOCIAL_LINKS.map((link) => link.href),
  };
}

/** Fil d'Ariane (schema.org BreadcrumbList) : adresses absolues, dans l'ordre. */
export function breadcrumbJsonLd(items: readonly { name: string; url: string }[]): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

/**
 * JSON prêt à placer dans un <script type="application/ld+json"> : `<`, `>`, `&` et les fins de
 * ligne Unicode sont échappés, un texte venant de l'API ne peut donc pas fermer la balise.
 */
export function serializeJsonLd(data: readonly JsonLd[]): string {
  const value = data.length === 1 ? data[0] : data;
  return JSON.stringify(value).replace(
    /[<>&\u2028\u2029]/g,
    (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );
}
