import { legacyRedirectTarget, trailingSlashTarget } from './redirects';

describe('legacy redirects', () => {
  it.each([
    ['/contact-us', '/contact/'],
    ['/contact-us/', '/contact/'],
    ['/Contact-Us/old/page/', '/contact/'],
    ['/en/contact-us/', '/en/contact/'],
    ['/accommodation/studios/', '/nos-hebergements/'],
    ['/en/accommodation/studios', '/en/accommodation/'],
    ['/annulation-reservation/', '/'],
    ['/resultats-de-recherche/', '/'],
    ['/page-de-construction/', '/'],
  ])('sends the WordPress address %s to %s', (from, to) => {
    expect(legacyRedirectTarget(from)).toBe(to);
  });

  it.each([
    ['/en/notre-hotel/', '/en/our-hotel/'],
    ['/en/nos-hebergements', '/en/accommodation/'],
    ['/en/seminaires/', '/en/meetings-events/'],
    ['/en/reservation/', '/en/booking/'],
    ['/en/confirmation-reservation/', '/en/booking-confirmation/'],
  ])('sends the old English address %s to %s', (from, to) => {
    expect(legacyRedirectTarget(from)).toBe(to);
  });

  it.each([
    '/',
    '/en/',
    '/contact/',
    '/en/contact/',
    '/en/restaurant/',
    '/contact-usx/',
    '/accommodation/studio-test/',
    '/en/accommodation/studio-test/',
  ])('leaves the current address %s alone', (path) => {
    expect(legacyRedirectTarget(path)).toBeNull();
  });
});

describe('trailing slash', () => {
  it('adds the final slash to a page address', () => {
    expect(trailingSlashTarget('/notre-hotel')).toBe('/notre-hotel/');
    expect(trailingSlashTarget('/en')).toBe('/en/');
    expect(trailingSlashTarget('/accommodation/studio-test')).toBe('/accommodation/studio-test/');
  });

  it('leaves files and addresses that already have it', () => {
    for (const path of ['/', '/en/', '/config.json', '/assets/logo.svg', '/main-AB12CD34.js']) {
      expect(trailingSlashTarget(path)).toBeNull();
    }
  });
});
