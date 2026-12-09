import {
  DEFAULT_SEARCH,
  bookingParams,
  hasSearchParams,
  isIsoDate,
  nightsBetween,
  parseSearch,
  parseStep,
  sameSearch,
  todayInDakar,
} from './booking-query';

const TODAY = '2030-03-10';

/** Lecteur de paramètres à partir d'une adresse (`?in=…`). */
const reader = (query: string) => {
  const params = new URLSearchParams(query);
  return (name: string) => params.get(name);
};

describe('isIsoDate', () => {
  it('accepts a real date in the API format only', () => {
    expect(isIsoDate('2030-02-28')).toBe(true);
    expect(isIsoDate('2032-02-29')).toBe(true);
    expect(isIsoDate('2030-02-29')).toBe(false);
    expect(isIsoDate('2030-02-31')).toBe(false);
    expect(isIsoDate('2030-2-3')).toBe(false);
    expect(isIsoDate('03/02/2030')).toBe(false);
    expect(isIsoDate('')).toBe(false);
    expect(isIsoDate(null)).toBe(false);
  });
});

describe('nightsBetween', () => {
  it('counts the nights, the departure day excluded', () => {
    expect(nightsBetween('2030-03-10', '2030-03-11')).toBe(1);
    expect(nightsBetween('2030-03-30', '2030-04-02')).toBe(3);
    expect(nightsBetween('2030-01-01', '2031-01-02')).toBe(366);
  });

  it('gives 0 without a valid period', () => {
    expect(nightsBetween('2030-03-10', '2030-03-10')).toBe(0);
    expect(nightsBetween('2030-03-11', '2030-03-10')).toBe(0);
    expect(nightsBetween('', '2030-03-10')).toBe(0);
  });
});

describe('todayInDakar', () => {
  it('uses the Dakar day (UTC), whatever the time zone of the visitor', () => {
    expect(todayInDakar(new Date('2030-03-10T23:30:00Z'))).toBe('2030-03-10');
    expect(todayInDakar(new Date('2030-03-10T23:30:00-05:00'))).toBe('2030-03-11');
    expect(todayInDakar(new Date('2030-03-11T00:30:00+02:00'))).toBe('2030-03-10');
  });
});

describe('parseSearch', () => {
  it('gives the default search for an empty address', () => {
    expect(parseSearch(reader(''), TODAY)).toEqual(DEFAULT_SEARCH);
  });

  it('reads every parameter of the template', () => {
    expect(
      parseSearch(
        reader('in=2030-03-12&out=2030-03-15&qty=2&ad=3&ch=1&cat=studio&room=studio-ella'),
        TODAY,
      ),
    ).toEqual({
      checkIn: '2030-03-12',
      checkOut: '2030-03-15',
      rooms: 2,
      adults: 3,
      children: 1,
      category: 'STUDIO',
      accommodation: 'studio-ella',
    });
    expect(parseSearch(reader('cat=room'), TODAY).category).toBe('ROOM');
  });

  it('keeps an arrival today and drops one in the past (Dakar day)', () => {
    expect(parseSearch(reader('in=2030-03-10&out=2030-03-11'), TODAY).checkIn).toBe('2030-03-10');
    const past = parseSearch(reader('in=2030-03-09&out=2030-03-11'), TODAY);
    expect(past.checkIn).toBe('');
    expect(past.checkOut).toBe('');
  });

  it('drops a departure that is not after the arrival, or without arrival', () => {
    expect(parseSearch(reader('in=2030-03-12&out=2030-03-12'), TODAY).checkOut).toBe('');
    expect(parseSearch(reader('in=2030-03-12&out=2030-03-11'), TODAY).checkOut).toBe('');
    expect(parseSearch(reader('out=2030-03-15'), TODAY).checkOut).toBe('');
  });

  it('accepts 366 nights and drops the departure at 367', () => {
    expect(parseSearch(reader('in=2030-03-12&out=2031-03-13'), TODAY).checkOut).toBe('2031-03-13');
    expect(parseSearch(reader('in=2030-03-12&out=2031-03-14'), TODAY).checkOut).toBe('');
  });

  it('drops invalid dates', () => {
    const search = parseSearch(reader('in=2030-02-31&out=demain'), TODAY);
    expect(search.checkIn).toBe('');
    expect(search.checkOut).toBe('');
  });

  it('puts numbers outside the choices back to their default', () => {
    for (const qty of ['0', '5', 'x', '1.5', '-1', '01', '']) {
      expect(parseSearch(reader(`qty=${qty}`), TODAY).rooms).toBe(1);
    }
    expect(parseSearch(reader('qty=1'), TODAY).rooms).toBe(1);
    expect(parseSearch(reader('qty=4'), TODAY).rooms).toBe(4);
    expect(parseSearch(reader('ad=0'), TODAY).adults).toBe(2);
    expect(parseSearch(reader('ad=1'), TODAY).adults).toBe(1);
    expect(parseSearch(reader('ad=4'), TODAY).adults).toBe(4);
    expect(parseSearch(reader('ad=5'), TODAY).adults).toBe(2);
    expect(parseSearch(reader('ch=0'), TODAY).children).toBe(0);
    expect(parseSearch(reader('ch=3'), TODAY).children).toBe(3);
    expect(parseSearch(reader('ch=4'), TODAY).children).toBe(0);
  });

  it('ignores an unknown category and a malformed slug', () => {
    expect(parseSearch(reader('cat=chambres'), TODAY).category).toBeNull();
    expect(parseSearch(reader('room=<script>'), TODAY).accommodation).toBe('');
    expect(parseSearch(reader(`room=${'a'.repeat(61)}`), TODAY).accommodation).toBe('');
    expect(parseSearch(reader('room=chambre-inconnue'), TODAY).accommodation).toBe(
      'chambre-inconnue',
    );
  });
});

describe('hasSearchParams', () => {
  it('is true as soon as one stay parameter is present', () => {
    expect(hasSearchParams(reader(''))).toBe(false);
    expect(hasSearchParams(reader('step=details'))).toBe(false);
    expect(hasSearchParams(reader('room=studio-ella'))).toBe(true);
    expect(hasSearchParams(reader('ch=0'))).toBe(true);
  });
});

describe('parseStep', () => {
  it('reads the step, Séjour by default', () => {
    expect(parseStep(reader(''))).toBe('stay');
    expect(parseStep(reader('step=details'))).toBe('details');
    expect(parseStep(reader('step=review'))).toBe('review');
    expect(parseStep(reader('step=done'))).toBe('done');
    expect(parseStep(reader('step=stay'))).toBe('stay');
    expect(parseStep(reader('step=paiement'))).toBe('stay');
  });
});

describe('bookingParams', () => {
  it('gives a bare address for the default search', () => {
    expect(bookingParams(DEFAULT_SEARCH)).toEqual({});
  });

  it('writes only what differs from the defaults, and the step', () => {
    expect(
      bookingParams(
        {
          ...DEFAULT_SEARCH,
          checkIn: '2030-03-12',
          checkOut: '2030-03-15',
          rooms: 2,
          category: 'ROOM',
          accommodation: 'chambre-deluxe',
        },
        'details',
      ),
    ).toEqual({
      in: '2030-03-12',
      out: '2030-03-15',
      qty: '2',
      cat: 'room',
      room: 'chambre-deluxe',
      step: 'details',
    });
    expect(bookingParams({ ...DEFAULT_SEARCH, adults: 1, children: 2 })).toEqual({
      ad: '1',
      ch: '2',
    });
  });

  it('never writes a departure without arrival', () => {
    expect(bookingParams({ ...DEFAULT_SEARCH, checkOut: '2030-03-15' })).toEqual({});
  });

  it('round-trips with parseSearch', () => {
    const search = {
      ...DEFAULT_SEARCH,
      checkIn: '2030-03-12',
      checkOut: '2030-04-12',
      rooms: 3,
      adults: 4,
      children: 3,
      category: 'STUDIO' as const,
      accommodation: 'studio-romy',
    };
    const query = new URLSearchParams(bookingParams(search)).toString();
    expect(parseSearch(reader(query), TODAY)).toEqual(search);
  });
});

describe('sameSearch', () => {
  it('compares every field', () => {
    expect(sameSearch(DEFAULT_SEARCH, { ...DEFAULT_SEARCH })).toBe(true);
    expect(sameSearch(DEFAULT_SEARCH, { ...DEFAULT_SEARCH, children: 1 })).toBe(false);
  });
});
