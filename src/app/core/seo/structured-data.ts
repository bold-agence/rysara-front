import { HOTEL_CONTACT, HOTEL_LOCATION, HOTEL_SOCIAL_LINKS } from '../constants/hotel.constants';
import { absolutePath } from '../i18n/route-paths';
import { JsonLd, JsonLdContext } from './seo.model';
import { homeDescription, siteName } from './site-texts';

/** Photo de l'hôtel utilisée pour le partage et les données structurées. */
export const DEFAULT_SEO_IMAGE = '/assets/facade.webp';

/** L'hôtel (schema.org Hotel), sur la page d'accueil. */
export function hotelJsonLd({ siteUrl, lang }: JsonLdContext): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'Hotel',
    name: siteName(),
    description: homeDescription(),
    url: siteUrl + absolutePath('home', lang),
    image: siteUrl + DEFAULT_SEO_IMAGE,
    telephone: HOTEL_CONTACT.phone.href.replace('tel:', ''),
    email: HOTEL_CONTACT.email.display,
    address: {
      '@type': 'PostalAddress',
      streetAddress: HOTEL_LOCATION.streetAddress,
      addressLocality: HOTEL_LOCATION.addressLocality,
      addressRegion: HOTEL_LOCATION.addressRegion,
      addressCountry: HOTEL_LOCATION.addressCountry,
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: HOTEL_LOCATION.latitude,
      longitude: HOTEL_LOCATION.longitude,
    },
    hasMap: HOTEL_CONTACT.mapsUrl,
    starRating: { '@type': 'Rating', ratingValue: HOTEL_LOCATION.starRating },
    sameAs: HOTEL_SOCIAL_LINKS.filter((link) => link.label !== 'WhatsApp').map((link) => link.href),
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
