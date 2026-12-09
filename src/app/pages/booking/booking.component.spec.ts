import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  ParamMap,
  Router,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { AvailabilityService } from '../../core/data/availability/availability.service';
import { Extra } from '../../core/data/extra/extra.model';
import { ReservationService } from '../../core/data/reservation/reservation.service';
import { CURRENT_LANG } from '../../core/i18n/current-lang';
import { testRoom, testStudio } from '../../testing/accommodations';
import { testAvailability, testQuote } from '../../testing/stays';
import { BookingComponent } from './booking.component';
import { BookingData } from './booking.resolver';
import { QUOTE_DEBOUNCE_MS } from './booking.store';

const N = ' ';
const ROOMS = Array.from({ length: 4 }, (_, index) =>
  testRoom({
    slug: `room-${index + 1}`,
    name: { fr: `Chambre ${index + 1}`, en: `Room ${index + 1}` },
    maxChildren: index > 1 ? 1 : 0,
  }),
);
const STUDIO = testStudio({ slug: 'studio-1', name: { fr: 'Studio 1', en: 'Studio 1' } });
const EXTRAS: Extra[] = [
  {
    code: 'trf-in',
    name: { fr: 'Transfert', en: 'Transfer' },
    description: { fr: 'À l’arrivée', en: 'On arrival' },
    price: 35_000,
    billing: 'FLAT',
    onRequest: false,
  },
];
const DATA: BookingData = { accommodations: [...ROOMS, STUDIO], extras: EXTRAS };
const STAY = { in: '2030-03-12', out: '2030-03-15' };

describe('BookingComponent', () => {
  let fixture: ComponentFixture<BookingComponent>;
  let element: HTMLElement;
  let params: BehaviorSubject<ParamMap>;
  const quote = vi.fn();

  async function render(query: Record<string, string> = {}): Promise<void> {
    params = new BehaviorSubject(convertToParamMap(query));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: CURRENT_LANG, useValue: 'fr' },
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: params,
            get snapshot() {
              return { queryParamMap: params.value, data: { booking: DATA } };
            },
          },
        },
        {
          provide: AvailabilityService,
          useValue: {
            checkStay: () =>
              of(
                DATA.accommodations.map((item) =>
                  testAvailability(item.slug, { accommodationAmount: 400_000 }),
                ),
              ),
          },
        },
        { provide: ReservationService, useValue: { quote } },
      ],
    });
    vi.spyOn(TestBed.inject(Router), 'navigate').mockImplementation((_, extras) => {
      params.next(convertToParamMap(extras?.queryParams ?? {}));
      return Promise.resolve(true);
    });
    fixture = TestBed.createComponent(BookingComponent);
    element = fixture.nativeElement;
    document.body.appendChild(element);
    await settle();
  }

  /** Rendu, effets et minuteries (temps simulé : pas de whenStable). */
  async function settle(ms = 0): Promise<void> {
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(ms);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
  }

  const text = (selector: string) =>
    (element.querySelector(selector)?.textContent ?? '').replace(/[ \t\n\r]+/g, ' ').trim();
  const cards = () =>
    Array.from(element.querySelectorAll<HTMLButtonElement>('.rroom')).map((card) =>
      card.getAttribute('data-slug'),
    );

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2030-03-01T12:00:00Z'));
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    sessionStorage.clear();
    quote.mockReset();
    quote.mockReturnValue(of(testQuote({ amount: 435_000 })));
  });

  afterEach(() => {
    fixture?.destroy();
    element?.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('renders the hero, the steps, the first page of the list and the empty summary', async () => {
    await render();
    expect(text('h1')).toBe('Réservation');
    const steps = element.querySelectorAll<HTMLButtonElement>('#steps button');
    expect(steps[0].getAttribute('aria-current')).toBe('step');
    expect(steps[1].disabled).toBe(true);
    expect(document.body.classList.contains('page-resa')).toBe(true);
    expect(element.querySelector('#resApp')!.classList.contains('is-s1')).toBe(true);
    expect(cards()).toEqual(['room-1', 'room-2', 'room-3', 'room-4']);
    expect(text('.res-count__main')).toBe('5 hébergements disponibles');
    expect(text('.res-count__range')).toBe('1–4 sur 5');
    expect(element.querySelectorAll('.res-pages .pg')).toHaveLength(4);
    expect(text('.res-tabs [aria-selected="true"]')).toBe('Tous 5');
    expect(text('.res-sum__name')).toBe('Choisissez un hébergement');
    expect(element.querySelector('.res-svc')).toBeNull();
    // Tri par prix : sans dates, dans un groupe désactivé.
    expect(element.querySelector('#rsSort optgroup')!.getAttribute('label')).toBe(
      'Choisissez vos dates pour trier par prix',
    );
    expect(element.querySelector<HTMLOptionElement>('#rsSort option[value="asc"]')!.disabled).toBe(
      true,
    );
    fixture.destroy();
    expect(document.body.classList.contains('page-resa')).toBe(false);
  });

  it('shows the API amounts, the extras, the summary and the mobile bar for a chosen stay', async () => {
    await render({ in: STAY.in, out: STAY.out, room: 'room-2' });
    await settle(QUOTE_DEBOUNCE_MS);
    const card = element.querySelector('.rroom[data-slug="room-2"]')!;
    expect(card.getAttribute('aria-checked')).toBe('true');
    expect(card.getAttribute('tabindex')).toBe('0');
    expect(text('.rroom[data-slug="room-2"] .rroom__price b')).toBe(`400${N}000${N}FCFA`);
    expect(text('.res-sum__name')).toBe('Chambre 2');
    expect(text('.res-sum__total b')).toBe(`435${N}000${N}FCFA`);
    expect(text('.res-mbar__txt')).toContain('Chambre 2 · 3 nuits');
    expect(text('.res-svc .svc__price')).toBe(`35${N}000${N}FCFA`);

    quote.mockReturnValue(
      of(
        testQuote({
          amount: 470_000,
          extras: [
            {
              code: 'trf-in',
              name: EXTRAS[0].name,
              billing: 'FLAT',
              unitPrice: 35_000,
              quantity: 1,
              amount: 35_000,
            },
          ],
        }),
      ),
    );
    element.querySelector<HTMLInputElement>('.svc input')!.click();
    await settle(QUOTE_DEBOUNCE_MS);
    expect(text('.res-sum__svc dt')).toBe('Transfert');
    expect(text('.res-sum__svc dd')).toBe(`+ 35${N}000${N}FCFA`);
    expect(text('.res-sum__total b')).toBe(`470${N}000${N}FCFA`);
  });

  it('moves the choice with the arrow keys (radio group)', async () => {
    await render({ room: 'room-1' });
    const first = element.querySelector<HTMLButtonElement>('.rroom[data-slug="room-1"]')!;
    first.focus();
    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await settle();
    const second = element.querySelector<HTMLButtonElement>('.rroom[data-slug="room-2"]')!;
    expect(second.getAttribute('aria-checked')).toBe('true');
    expect(document.activeElement).toBe(second);
    second.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    second.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    await settle();
    expect(document.activeElement?.getAttribute('data-slug')).toBe('room-4');
  });

  it('proposes the right fix for an empty list', async () => {
    await render({ ad: '3' });
    expect(text('.res-empty__t')).toBe('Aucun hébergement pour 3 adultes');
    element.querySelector<HTMLButtonElement>('.res-empty .btn')!.click();
    await settle();
    expect(cards()).toHaveLength(4);
    expect(element.querySelector<HTMLSelectElement>('#rsAd')!.value).toBe('2');
  });

  it('« Continuer » opens the calendar without dates, then goes to the details step', async () => {
    await render();
    element.querySelector<HTMLButtonElement>('.res-actions .btn')!.click();
    await settle();
    vi.advanceTimersToNextFrame();
    await settle();
    expect(text('.res-error')).toBe("Choisissez vos dates d'arrivée et de départ.");
    expect(element.querySelector<HTMLElement>('#rsCal')!.hidden).toBe(false);
    expect(element.querySelector('#rsInBtn')!.classList.contains('invalid')).toBe(true);
    expect(element.querySelector('#resApp')!.classList.contains('cal-open')).toBe(true);

    fixture.destroy();
    element.remove();
    TestBed.resetTestingModule();
    await render({ in: STAY.in, out: STAY.out, room: 'room-1' });
    element.querySelector<HTMLButtonElement>('.res-mbar .btn')!.click();
    await settle();
    expect(text('.res-step__title')).toBe('Vos coordonnées');
    expect(document.activeElement?.id).toBe('t3');
    expect(element.querySelector('#resApp')!.classList.contains('is-s1')).toBe(false);
    expect(
      element.querySelectorAll<HTMLButtonElement>('#steps button')[1].getAttribute('aria-current'),
    ).toBe('step');
  });
});
