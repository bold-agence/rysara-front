import { Extra } from '../../core/data/extra/extra.model';
import { NO_PRICES, contactPrices } from './contact-prices';

const extra = (overrides: Partial<Extra>): Extra => ({
  code: 'trf-in',
  name: { fr: 'Navette', en: 'Shuttle' },
  description: { fr: '', en: '' },
  price: 41_000,
  billing: 'FLAT',
  onRequest: false,
  ...overrides,
});

const transfer = extra({});
const driver = extra({ code: 'chauffeur', price: 27_000, billing: 'PER_DAY' });

describe('contact prices', () => {
  it('reads the shuttle and driver amounts from the API extras', () => {
    expect(contactPrices([driver, transfer])).toEqual({ transfer: 41_000, driver: 27_000 });
  });

  it('gives no amount when the API did not answer', () => {
    expect(contactPrices(null)).toEqual(NO_PRICES);
  });

  it('gives no amount for a missing extra', () => {
    expect(contactPrices([driver])).toEqual({ transfer: null, driver: 27_000 });
    expect(contactPrices([])).toEqual(NO_PRICES);
  });

  it('gives no amount for an extra on request, without price, or billed otherwise', () => {
    expect(contactPrices([extra({ onRequest: true }), driver]).transfer).toBeNull();
    expect(contactPrices([extra({ price: null }), driver]).transfer).toBeNull();
    expect(contactPrices([extra({ price: 0 }), driver]).transfer).toBeNull();
    expect(contactPrices([extra({ billing: 'PER_NIGHT' }), driver]).transfer).toBeNull();
    expect(contactPrices([transfer, { ...driver, billing: 'FLAT' }]).driver).toBeNull();
  });
});
