import { TEST_HOTEL_INFO } from '../../testing/hotel-info';
import { breadcrumbJsonLd, hotelJsonLd, serializeJsonLd } from './structured-data';

describe('structured data', () => {
  it('describes the hotel with absolute addresses and the API coordinates and hours', () => {
    const hotel = hotelJsonLd({
      siteUrl: 'https://www.example.com',
      lang: 'en',
      hotel: TEST_HOTEL_INFO,
    });
    expect(hotel).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'Hotel',
      url: 'https://www.example.com/en/',
      image: 'https://www.example.com/assets/facade.webp',
      telephone: '+221301234567',
      email: 'contact@example.com',
      address: {
        '@type': 'PostalAddress',
        streetAddress: '1, Rue de l’Essai',
        addressRegion: 'Quartier Test',
        addressLocality: 'Ville Test',
        addressCountry: 'SN',
      },
      checkinTime: '14:30',
      checkoutTime: '11:00',
      starRating: { '@type': 'Rating', ratingValue: 4 },
    });
    expect(hotel['sameAs']).not.toContainEqual(expect.stringContaining('wa.me'));
  });

  it('leaves out the coordinates and hours when the API gave none', () => {
    const hotel = hotelJsonLd({ siteUrl: 'https://www.example.com', lang: 'fr', hotel: null });
    for (const key of ['telephone', 'email', 'address', 'checkinTime', 'checkoutTime']) {
      expect(hotel[key], key).toBeUndefined();
    }
    expect(hotel['geo']).toBeDefined();
  });

  it('numbers the breadcrumb items from 1', () => {
    const breadcrumb = breadcrumbJsonLd([
      { name: 'Accueil', url: 'https://www.example.com/' },
      { name: 'Studio Test', url: 'https://www.example.com/accommodation/studio-test/' },
    ]);
    expect(breadcrumb['itemListElement']).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Accueil', item: 'https://www.example.com/' },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Studio Test',
        item: 'https://www.example.com/accommodation/studio-test/',
      },
    ]);
  });

  it('cannot close its <script> tag, whatever the text', () => {
    const name = '</script><script>alert(1)</script> & \u2028\u2029';
    const json = serializeJsonLd([{ '@type': 'Thing', name }]);
    expect(json).not.toMatch(/[<>&\u2028\u2029]/);
    expect(json).toContain('\\u003c/script\\u003e');
    expect(JSON.parse(json)).toEqual({ '@type': 'Thing', name });
  });

  it('writes a list when the page has several objects', () => {
    const json = serializeJsonLd([{ '@type': 'A' }, { '@type': 'B' }]);
    expect(JSON.parse(json)).toEqual([{ '@type': 'A' }, { '@type': 'B' }]);
  });
});
