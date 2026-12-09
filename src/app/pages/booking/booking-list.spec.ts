import { Accommodation } from '../../core/data/accommodation/accommodation.model';
import { StayAvailability } from '../../core/data/availability/availability.model';
import { testRoom, testStudio } from '../../testing/accommodations';
import { testAvailability } from '../../testing/stays';
import {
  RoomListInput,
  buildRoomList,
  fitsGuests,
  hasFreeRooms,
  pageOf,
  roomsLeft,
} from './booking-list';

/** Les 8 hébergements du seed, avec leurs capacités et surfaces. */
const STANDARD = testRoom({ slug: 'standard', surfaceArea: 20, maxAdults: 2, maxChildren: 0 });
const SUPERIOR = testRoom({ slug: 'superior', surfaceArea: 30, maxAdults: 2, maxChildren: 0 });
const DELUXE = testRoom({ slug: 'deluxe', surfaceArea: 30, maxAdults: 2, maxChildren: 1 });
const SUITE = testRoom({ slug: 'suite', surfaceArea: 35, maxAdults: 2, maxChildren: 1 });
const ELLA = testStudio({ slug: 'ella', surfaceArea: 58 });
const IMRAN = testStudio({ slug: 'imran', surfaceArea: 85 });
const SHEERAN = testStudio({ slug: 'sheeran', surfaceArea: 56 });
const ROMY = testStudio({ slug: 'romy', surfaceArea: 59 });
const ALL: readonly Accommodation[] = [
  STANDARD,
  SUPERIOR,
  DELUXE,
  SUITE,
  ELLA,
  IMRAN,
  SHEERAN,
  ROMY,
];

const slugs = (list: readonly Accommodation[]) => list.map((item) => item.slug);

function availabilityOf(
  entries: Record<string, Partial<StayAvailability>> = {},
): Map<string, StayAvailability> {
  return new Map(
    ALL.map((item) => [
      item.slug,
      testAvailability(item.slug, {
        freeRooms: item.category === 'ROOM' ? 4 : 1,
        ...entries[item.slug],
      }),
    ]),
  );
}

function input(overrides: Partial<RoomListInput> = {}): RoomListInput {
  return {
    accommodations: ALL,
    availability: null,
    rooms: 1,
    adults: 2,
    children: 0,
    category: null,
    sort: 'reco',
    page: 1,
    ...overrides,
  };
}

describe('fitsGuests', () => {
  it('multiplies the capacity by the number of rooms, like the API', () => {
    expect(fitsGuests(STANDARD, 1, 2, 0)).toBe(true);
    expect(fitsGuests(STANDARD, 1, 3, 0)).toBe(false);
    expect(fitsGuests(STANDARD, 2, 4, 0)).toBe(true);
    expect(fitsGuests(STANDARD, 2, 4, 1)).toBe(false);
    expect(fitsGuests(DELUXE, 1, 2, 1)).toBe(true);
    expect(fitsGuests(DELUXE, 1, 2, 2)).toBe(false);
    expect(fitsGuests(DELUXE, 3, 2, 3)).toBe(true);
  });
});

describe('hasFreeRooms', () => {
  it('accepts everything without dates, except a studio asked more than once', () => {
    expect(hasFreeRooms(STANDARD, null, 4)).toBe(true);
    expect(hasFreeRooms(ELLA, null, 1)).toBe(true);
    expect(hasFreeRooms(ELLA, null, 2)).toBe(false);
  });

  it('compares the free rooms with the rooms asked, at the bound', () => {
    const availability = availabilityOf({ standard: { freeRooms: 2 } });
    expect(hasFreeRooms(STANDARD, availability, 2)).toBe(true);
    expect(hasFreeRooms(STANDARD, availability, 3)).toBe(false);
    expect(hasFreeRooms(ELLA, availability, 1)).toBe(true);
    expect(hasFreeRooms(ELLA, availability, 2)).toBe(false);
  });

  it('refuses an accommodation missing from the answer (hidden meanwhile)', () => {
    expect(hasFreeRooms(testRoom({ slug: 'gone' }), availabilityOf(), 1)).toBe(false);
  });
});

describe('roomsLeft', () => {
  it('shows « only n left » for a room with 1 or 2 free rooms', () => {
    expect(roomsLeft(STANDARD, availabilityOf({ standard: { freeRooms: 1 } }))).toBe(1);
    expect(roomsLeft(STANDARD, availabilityOf({ standard: { freeRooms: 2 } }))).toBe(2);
    expect(roomsLeft(STANDARD, availabilityOf({ standard: { freeRooms: 3 } }))).toBeNull();
    expect(roomsLeft(STANDARD, availabilityOf({ standard: { freeRooms: 0 } }))).toBeNull();
  });

  it('never for a studio, nor without dates', () => {
    expect(roomsLeft(ELLA, availabilityOf())).toBeNull();
    expect(roomsLeft(STANDARD, null)).toBeNull();
  });
});

describe('buildRoomList', () => {
  it('lists everything in the display order, 4 per page', () => {
    const list = buildRoomList(input());
    expect(list.counts).toEqual({ all: 8, ROOM: 4, STUDIO: 4 });
    expect(list.pageCount).toBe(2);
    expect(slugs(list.pageItems)).toEqual(['standard', 'superior', 'deluxe', 'suite']);
    expect(list.empty).toBeNull();
    const second = buildRoomList(input({ page: 2 }));
    expect(second.start).toBe(4);
    expect(slugs(second.pageItems)).toEqual(['ella', 'imran', 'sheeran', 'romy']);
  });

  it('brings a page out of bounds back', () => {
    expect(buildRoomList(input({ page: 9 })).page).toBe(2);
    expect(buildRoomList(input({ page: 0 })).page).toBe(1);
    expect(buildRoomList(input({ page: Number.NaN })).page).toBe(1);
  });

  it('filters by category, the counts staying for all tabs', () => {
    const list = buildRoomList(input({ category: 'STUDIO' }));
    expect(slugs(list.visible)).toEqual(['ella', 'imran', 'sheeran', 'romy']);
    expect(list.counts.all).toBe(8);
    expect(list.pageCount).toBe(1);
  });

  it('hides what is too small for the guests', () => {
    const list = buildRoomList(input({ children: 1 }));
    expect(list.tooSmall).toBe(2);
    expect(slugs(list.eligible)).toEqual(['deluxe', 'suite', 'ella', 'imran', 'sheeran', 'romy']);
  });

  it('hides the studios without dates when more than one room is asked, counted as hidden', () => {
    const list = buildRoomList(input({ rooms: 2 }));
    expect(list.unavailable).toBe(4);
    expect(list.counts).toEqual({ all: 4, ROOM: 4, STUDIO: 0 });
    expect(slugs(list.eligible)).toEqual(['standard', 'superior', 'deluxe', 'suite']);
  });

  it('hides what has not enough free rooms at these dates', () => {
    const availability = availabilityOf({ superior: { freeRooms: 1 } });
    const list = buildRoomList(input({ availability, rooms: 2, adults: 2 }));
    // 2 chambres : les studios (1 seul) et la Supérieure (1 libre) sont indisponibles.
    expect(list.unavailable).toBe(5);
    expect(slugs(list.eligible)).toEqual(['standard', 'deluxe', 'suite']);
  });

  it('sorts by price with the API amounts, on-quote last', () => {
    const availability = availabilityOf({
      standard: { accommodationAmount: 300 },
      superior: { accommodationAmount: 100 },
      deluxe: { accommodationAmount: 200 },
      suite: { accommodationAmount: 200 },
      ella: { accommodationAmount: null, onQuote: true },
      imran: { accommodationAmount: 50 },
      sheeran: { accommodationAmount: 400 },
      romy: { accommodationAmount: null, onQuote: true },
    });
    expect(slugs(buildRoomList(input({ availability, sort: 'asc' })).visible)).toEqual([
      'imran',
      'superior',
      'deluxe',
      'suite',
      'standard',
      'sheeran',
      'ella',
      'romy',
    ]);
    expect(slugs(buildRoomList(input({ availability, sort: 'desc' })).visible)).toEqual([
      'sheeran',
      'standard',
      'deluxe',
      'suite',
      'superior',
      'imran',
      'ella',
      'romy',
    ]);
  });

  it('keeps the display order for a price sort without dates', () => {
    expect(slugs(buildRoomList(input({ sort: 'asc' })).visible)).toEqual(slugs(ALL));
  });

  it('sorts by surface, largest first, ties in display order', () => {
    expect(slugs(buildRoomList(input({ sort: 'm2' })).visible)).toEqual([
      'imran',
      'romy',
      'ella',
      'sheeran',
      'suite',
      'superior',
      'deluxe',
      'standard',
    ]);
  });

  describe('empty list', () => {
    it('another category has results', () => {
      const availability = availabilityOf({
        ella: { freeRooms: 0 },
        imran: { freeRooms: 0 },
        sheeran: { freeRooms: 0 },
        romy: { freeRooms: 0 },
      });
      const list = buildRoomList(input({ availability, category: 'STUDIO' }));
      expect(list.empty).toBe('category');
      expect(list.counts.all).toBe(4);
    });

    it('everything is too small', () => {
      expect(buildRoomList(input({ adults: 4 })).empty).toBe('capacity');
      expect(buildRoomList(input({ adults: 4, rooms: 2 })).empty).toBeNull();
    });

    it('everything else is full', () => {
      const full = availabilityOf(
        Object.fromEntries(ALL.map((item) => [item.slug, { freeRooms: 0 }])),
      );
      expect(buildRoomList(input({ availability: full })).empty).toBe('full');
      // Trop petit pour les uns, complet pour les autres : « complet ».
      expect(buildRoomList(input({ availability: full, children: 1 })).empty).toBe('full');
    });

    it('no accommodation online at all', () => {
      expect(buildRoomList(input({ accommodations: [] })).empty).toBe('full');
    });
  });
});

describe('pageOf', () => {
  it('finds the page of an accommodation', () => {
    expect(pageOf(ALL, 'standard')).toBe(1);
    expect(pageOf(ALL, 'suite')).toBe(1);
    expect(pageOf(ALL, 'ella')).toBe(2);
    expect(pageOf(ALL, 'unknown')).toBe(1);
  });
});
