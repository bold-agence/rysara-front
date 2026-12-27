import { TEST_HOTEL_SETTINGS } from '../../../testing/hotel-info';
import {
  addressLines,
  addressParts,
  emailLink,
  hourText,
  phoneLink,
  toHotelInfo,
  whatsappLink,
} from './hotel-info';

describe('hotel info', () => {
  it('builds the displayed coordinates and their links from GET /api/settings', () => {
    expect(toHotelInfo(TEST_HOTEL_SETTINGS)).toEqual({
      name: 'Hôtel Essai',
      address: '1, Rue de l’Essai, Quartier Test, Ville Test',
      addressLines: ['1, Rue de l’Essai', 'Quartier Test, Ville Test'],
      street: '1, Rue de l’Essai',
      district: 'Quartier Test',
      city: 'Ville Test',
      phone: { display: '+221 30 123 45 67', href: 'tel:+221301234567' },
      whatsapp: { display: '+221 70 123 45 68', href: 'https://wa.me/221701234568' },
      email: { display: 'contact@example.com', href: 'mailto:contact@example.com' },
      checkInTime: '14:30',
      checkOutTime: '11:00',
    });
  });

  it('keeps the page without WhatsApp when the API has none', () => {
    expect(toHotelInfo({ ...TEST_HOTEL_SETTINGS, whatsapp: null })!.whatsapp).toBeNull();
    expect(toHotelInfo({ ...TEST_HOTEL_SETTINGS, whatsapp: '  ' })!.whatsapp).toBeNull();
  });

  it('gives nothing rather than a wrong value when the answer is unusable', () => {
    expect(toHotelInfo(null)).toBeNull();
    expect(toHotelInfo(undefined)).toBeNull();
    expect(toHotelInfo({})).toBeNull();
    for (const broken of [
      { name: '' },
      { address: undefined },
      { phone: 'appelez-nous' },
      { email: 'pas-un-email' },
      { checkInTime: '25:00' },
      { checkOutTime: '12h' },
    ]) {
      expect(toHotelInfo({ ...TEST_HOTEL_SETTINGS, ...broken }), JSON.stringify(broken)).toBeNull();
    }
  });

  it('writes the call and WhatsApp links with the international number', () => {
    expect(phoneLink('+221 30 123 45 67')!.href).toBe('tel:+221301234567');
    expect(phoneLink('00221 30 123 45 67')!.href).toBe('tel:+221301234567');
    expect(phoneLink('30 123 45 67')!.href).toBe('tel:301234567');
    expect(whatsappLink('+221 70 123 45 68')!.href).toBe('https://wa.me/221701234568');
    expect(whatsappLink('00221 70 123 45 68')!.href).toBe('https://wa.me/221701234568');
    expect(phoneLink('12')).toBeNull();
    expect(emailLink('Contact@Example.com ')).toEqual({
      display: 'Contact@Example.com',
      href: 'mailto:Contact@Example.com',
    });
    expect(emailLink('a@b')).toBeNull();
  });

  it('splits the address in two lines like the template (district and city on the second)', () => {
    expect(addressLines('8, Avenue Test, Quartier, Ville')).toEqual([
      '8, Avenue Test',
      'Quartier, Ville',
    ]);
    expect(addressLines('Rue Test, Quartier, Ville')).toEqual(['Rue Test', 'Quartier, Ville']);
    expect(addressLines('Rue Test, Ville')).toEqual(['Rue Test, Ville']);
    expect(addressLines('Rue Test')).toEqual(['Rue Test']);
    expect(addressParts('Rue Test, Ville')).toEqual({
      street: 'Rue Test',
      district: null,
      city: 'Ville',
    });
  });

  it('writes the hours the French and English way', () => {
    expect(hourText('15:00', 'fr')).toBe('15\u00a0h');
    expect(hourText('09:30', 'fr')).toBe('9\u00a0h\u00a030');
    expect(hourText('15:00', 'en')).toBe('3\u00a0pm');
    expect(hourText('12:00', 'en')).toBe('12\u00a0pm');
    expect(hourText('00:00', 'en')).toBe('12\u00a0am');
    expect(hourText('09:30', 'en')).toBe('9:30\u00a0am');
    // Forme des conditions générales.
    expect(hourText('15:00', 'fr', 'full')).toBe('15h00');
    expect(hourText('12:00', 'en', 'full')).toBe('12:00\u00a0pm');
  });
});
