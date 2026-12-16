import { Extra } from '../../core/data/extra/extra.model';
import { testRoom, testStudio } from '../../testing/accommodations';
import { testAvailability } from '../../testing/stays';
import {
  amountsBreakdown,
  cardInfo,
  cardPrice,
  countDetails,
  countText,
  daysLabel,
  emptyCategoryTexts,
  extraLineText,
  extraName,
  extraPrice,
  lineDays,
  formatDate,
  money,
  partyLabel,
  rangeText,
  roomsLeftText,
  startingPriceText,
  withServicesText,
} from './booking-texts';

/** Espace fine insécable (groupes de milliers et « FCFA »). */
const N = ' ';

const extra = (overrides: Partial<Extra> = {}): Extra => ({
  code: 'lit-sup',
  name: { fr: 'Lit supplémentaire', en: 'Extra bed' },
  description: { fr: '', en: '' },
  price: 25_000,
  billing: 'PER_NIGHT',
  onRequest: false,
  ...overrides,
});

describe('booking texts', () => {
  it('formats amounts like the template, in French and English', () => {
    expect(money(1_250_000, 'fr')).toBe(`1${N}250${N}000${N}FCFA`);
    expect(money(397_500, 'en')).toBe(`397,500${N}FCFA`);
  });

  it('formats dates in the template styles', () => {
    expect(formatDate('2030-03-12', 'fr', 'long')).toBe('mar. 12 mars 2030');
    expect(formatDate('2030-03-12', 'fr', 'fieldShort')).toBe('mar. 12 mars');
    expect(formatDate('2030-03-12', 'en', 'short')).toBe('12 Mar');
    expect(formatDate('', 'fr', 'long')).toBe('–');
  });

  it('describes the party, with the rooms beyond one', () => {
    expect(partyLabel(2, 0, 1)).toBe('2 adultes');
    expect(partyLabel(2, 1, 2)).toBe('2 adultes, 1 enfant · 2 chambres');
  });

  it('describes a card', () => {
    expect(cardInfo(testRoom(), 'fr')).toEqual([
      '20 m² · 1 lit King size · Vue sur le jardin',
      "Jusqu'à 2 adultes",
    ]);
    expect(startingPriceText(testStudio(), 'fr')).toBe(`dès 540${N}000${N}FCFA`);
  });

  describe('card price', () => {
    it('gives the starting price without dates or before the availability', () => {
      expect(cardPrice(testRoom(), undefined, 3, 1, 'fr')).toEqual({
        amount: `dès 132${N}500${N}FCFA`,
        detail: 'par nuit',
        minimumNights: false,
      });
      expect(cardPrice(testStudio(), testAvailability('studio-test'), 0, 1, 'fr').detail).toBe(
        'par semaine',
      );
    });

    it('shows the API amount, nights times the rate, and the rooms', () => {
      const entry = testAvailability('chambre-test', { accommodationAmount: 795_000 });
      expect(cardPrice(testRoom(), entry, 3, 2, 'fr')).toEqual({
        amount: `795${N}000${N}FCFA`,
        detail: `2 × 3 nuits × 132${N}500${N}FCFA`,
        minimumNights: false,
      });
    });

    it('names the package of a studio, with the minimum stay', () => {
      const entry = testAvailability('studio-test', {
        package: 'ONE_WEEK',
        accommodationAmount: 540_000,
        belowMinimumNights: true,
        minimumNights: 7,
      });
      expect(cardPrice(testStudio(), entry, 5, 1, 'fr')).toEqual({
        amount: `540${N}000${N}FCFA`,
        detail: 'Forfait 1 semaine',
        minimumNights: true,
      });
    });

    it('says « Sur devis » beyond a month', () => {
      const entry = testAvailability('studio-test', { onQuote: true, accommodationAmount: null });
      expect(cardPrice(testStudio(), entry, 32, 1, 'fr')).toMatchObject({
        amount: 'Sur devis',
        detail: "Séjour de plus d'un mois",
      });
    });
  });

  describe('extras', () => {
    it('gives the catalogue price with its unit', () => {
      expect(extraPrice(extra(), 'fr')).toBe(`25${N}000${N}FCFA / nuit`);
      expect(extraPrice(extra({ billing: 'FLAT', price: 35_000 }), 'fr')).toBe(`35${N}000${N}FCFA`);
      expect(extraPrice(extra({ onRequest: true, price: null }), 'fr')).toBe('Sur demande');
    });

    it('details an estimate: accommodation and services, without the unit', () => {
      expect(amountsBreakdown(530_000, 25_000, 'fr')).toBe(
        `Hébergement 530${N}000 · Services 25${N}000`,
      );
      expect(amountsBreakdown(1_200_000, 75_000, 'en')).toBe(
        'Hébergement 1,200,000 · Services 75,000',
      );
    });

    it('adds « + services » to an estimate without dates', () => {
      expect(withServicesText('dès 132 500 FCFA')).toBe('dès 132 500 FCFA + services');
    });

    it('gives the quote line, or the catalogue price while waiting', () => {
      const line = {
        code: 'lit-sup',
        name: { fr: '', en: '' },
        billing: 'PER_NIGHT' as const,
        unitPrice: 25_000,
        quantity: 3,
        amount: 75_000,
      };
      expect(extraLineText(extra(), line, 'fr')).toBe(`+ 75${N}000${N}FCFA (3 × 25${N}000)`);
      expect(extraLineText(extra(), undefined, 'fr')).toBe(`25${N}000${N}FCFA / nuit`);
      expect(extraLineText(extra({ billing: 'FLAT' }), undefined, 'fr')).toBe(
        `+ 25${N}000${N}FCFA`,
      );
      expect(extraLineText(extra(), { ...line, unitPrice: null, amount: null }, 'fr')).toBe(
        'Sur demande',
      );
    });
    it('names a per-day service with its days, whatever its code', () => {
      expect(daysLabel(1)).toBe('1 jour');
      expect(daysLabel(2)).toBe('2 jours');
      expect(extraName('Voiture avec chauffeur', 2)).toBe('Voiture avec chauffeur · 2 jours');
      expect(extraName('Navette golf', 1)).toBe('Navette golf · 1 jour');
      expect(extraName('Transfert aéroport', null)).toBe('Transfert aéroport');
      expect(lineDays({ billing: 'PER_DAY', quantity: 2 })).toBe(2);
      expect(lineDays({ billing: 'PER_DAY', quantity: null })).toBeNull();
      expect(lineDays({ billing: 'PER_NIGHT', quantity: 3 })).toBeNull();
      expect(lineDays({ billing: 'FLAT', quantity: 1 })).toBeNull();
    });

    it('gives the quote line of a per-day service with its days', () => {
      const chauffeur = extra({ code: 'chauffeur', billing: 'PER_DAY' });
      const line = {
        code: 'chauffeur',
        name: { fr: '', en: '' },
        billing: 'PER_DAY' as const,
        unitPrice: 25_000,
        quantity: 2,
        amount: 50_000,
      };
      expect(extraLineText(chauffeur, line, 'fr')).toBe(`+ 50${N}000${N}FCFA (2 × 25${N}000)`);
      expect(extraLineText(chauffeur, undefined, 'fr')).toBe(`25${N}000${N}FCFA / jour`);
    });
  });

  describe('list', () => {
    it('counts what is shown', () => {
      expect(countText(0, null)).toBe('Aucun résultat');
      expect(countText(1, 'ROOM')).toBe('1 chambre disponible');
      expect(countText(4, 'STUDIO')).toBe('4 appartements disponibles');
      expect(countText(8, null)).toBe('8 hébergements disponibles');
      expect(rangeText(4, 4, 8)).toBe('5–8 sur 8');
      expect(rangeText(0, 0, 0)).toBe('');
    });

    it('describes the stay and what is hidden', () => {
      const base = {
        checkIn: '2030-03-12',
        checkOut: '2030-03-15',
        nights: 3,
        adults: 2,
        children: 1,
        unavailable: 2,
        tooSmall: 1,
        checking: false,
      };
      expect(countDetails(base, 'fr')).toBe(
        'Du 12 mars au 15 mars · 3 nuits · 2 adultes, 1 enfant — masqués : 2 indisponibles à ces ' +
          'dates, 1 trop petit pour 2 adultes, 1 enfant',
      );
      expect(countDetails({ ...base, checking: true }, 'fr')).toBe(
        'Du 12 mars au 15 mars · 3 nuits · 2 adultes, 1 enfant · Vérification des disponibilités…',
      );
      expect(countDetails({ ...base, nights: 0, unavailable: 0, tooSmall: 0 }, 'fr')).toBe(
        'Ajoutez vos dates pour voir le prix du séjour · 2 adultes, 1 enfant',
      );
    });

    it('words the empty states and the rooms left', () => {
      expect(emptyCategoryTexts('STUDIO', 1)).toEqual({
        title: 'Aucun appartement pour cette recherche',
        text: '1 autre hébergement correspond à vos dates et au nombre de personnes.',
      });
      expect(roomsLeftText(1)).toBe('Plus que 1 chambre à ces dates');
      expect(roomsLeftText(2)).toBe('Plus que 2 chambres à ces dates');
    });
  });
});
