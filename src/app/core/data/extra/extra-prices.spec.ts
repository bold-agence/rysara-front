import { Extra } from './extra.model';
import { NO_PRICES, extraPrices } from './extra-prices';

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
const extraBed = extra({ code: 'lit-sup', price: 23_000, billing: 'PER_NIGHT' });

describe('extra prices', () => {
  it('reads the shuttle and driver amounts from the API extras', () => {
    expect(extraPrices([driver, transfer])).toEqual({
      transfer: 41_000,
      driver: 27_000,
      extraBed: null,
    });
    expect(extraPrices([extraBed, driver, transfer]).extraBed).toBe(23_000);
  });

  it('gives no amount when the API did not answer', () => {
    expect(extraPrices(null)).toEqual(NO_PRICES);
  });

  it('gives no amount for a missing extra', () => {
    expect(extraPrices([driver])).toEqual({ transfer: null, driver: 27_000, extraBed: null });
    expect(extraPrices([])).toEqual(NO_PRICES);
  });

  it('gives no amount for an extra on request, without price, or billed otherwise', () => {
    expect(extraPrices([extra({ onRequest: true }), driver]).transfer).toBeNull();
    expect(extraPrices([extra({ price: null }), driver]).transfer).toBeNull();
    expect(extraPrices([extra({ price: 0 }), driver]).transfer).toBeNull();
    expect(extraPrices([extra({ billing: 'PER_NIGHT' }), driver]).transfer).toBeNull();
    expect(extraPrices([transfer, { ...driver, billing: 'FLAT' }]).driver).toBeNull();
    expect(extraPrices([{ ...extraBed, billing: 'PER_DAY' }]).extraBed).toBeNull();
    expect(extraPrices([{ ...extraBed, onRequest: true }]).extraBed).toBeNull();
  });
});
