import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Extra } from '../../../core/data/extra/extra.model';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { BookingStore, ChosenExtra } from '../booking.store';
import { BookingExtrasComponent } from './booking-extras.component';

const extra = (code: string, billing: Extra['billing']): Extra => ({
  code,
  name: { fr: code, en: code },
  description: { fr: '', en: '' },
  price: 25_000,
  billing,
  onRequest: false,
});

/** Deux services par jour aux codes quelconques, et un forfait. */
const CATALOG = [extra('trf-in', 'FLAT'), extra('navette', 'PER_DAY'), extra('bateau', 'PER_DAY')];

describe('BookingExtrasComponent', () => {
  const store = {
    extrasCatalog: signal<readonly Extra[]>(CATALOG),
    extras: signal<readonly string[]>([]),
    chosenExtras: signal<readonly ChosenExtra[]>([]),
    nights: signal(3),
    toggleExtra: vi.fn(),
    setExtraDays: vi.fn(),
  };

  function render() {
    TestBed.configureTestingModule({
      providers: [
        { provide: CURRENT_LANG, useValue: 'fr' },
        { provide: BookingStore, useValue: store },
      ],
    });
    const fixture = TestBed.createComponent(BookingExtrasComponent);
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(() => {
    store.extras.set([]);
    store.chosenExtras.set([]);
    store.nights.set(3);
    vi.clearAllMocks();
  });

  it('shows a « Jours » field for each checked per-day service, from 1 to the nights', () => {
    store.extras.set(['trf-in', 'navette']);
    store.chosenExtras.set([
      { extra: CATALOG[0], days: null },
      { extra: CATALOG[1], days: 2 },
    ]);
    const element = render().nativeElement as HTMLElement;
    const fields = element.querySelectorAll('.svc-days');
    expect(fields.length).toBe(1);
    expect(fields[0].getAttribute('data-svc-days')).toBe('navette');
    const select = fields[0].querySelector<HTMLSelectElement>('select')!;
    const label = fields[0].querySelector('label')!;
    expect(label.getAttribute('for')).toBe(select.id);
    expect(label.textContent!.replace(/\s+/g, ' ').trim()).toBe('Jours – navette');
    expect(Array.from(select.options).map((option) => option.value)).toEqual(['1', '2', '3']);
    expect(select.value).toBe('2');
  });

  it('passes the chosen days to the store', () => {
    store.extras.set(['bateau']);
    store.chosenExtras.set([{ extra: CATALOG[2], days: 3 }]);
    const element = render().nativeElement as HTMLElement;
    const select = element.querySelector<HTMLSelectElement>('#svcDays-bateau')!;
    select.value = '1';
    select.dispatchEvent(new Event('change'));
    expect(store.setExtraDays).toHaveBeenCalledWith('bateau', 1);
  });

  it('has no field without dates (no days for the service)', () => {
    store.extras.set(['navette']);
    store.chosenExtras.set([{ extra: CATALOG[1], days: null }]);
    store.nights.set(0);
    const element = render().nativeElement as HTMLElement;
    expect(element.querySelector('.svc-days')).toBeNull();
    expect(element.querySelector<HTMLInputElement>('.svc[data-svc="navette"] input')!.checked).toBe(
      true,
    );
  });
});
