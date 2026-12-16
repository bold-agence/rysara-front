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

  const text = (element: Element | null) =>
    (element?.textContent ?? '').replace(/\s+/g, ' ').trim();

  it('shows « − n jours + » under the price of each checked per-day service only', () => {
    store.extras.set(['trf-in', 'navette']);
    store.chosenExtras.set([
      { extra: CATALOG[0], days: null },
      { extra: CATALOG[1], days: 2 },
    ]);
    const element = render().nativeElement as HTMLElement;
    const steppers = element.querySelectorAll('.svc__days');
    expect(steppers.length).toBe(1);
    const stepper = steppers[0];
    expect(stepper.closest('.svc')!.getAttribute('data-svc')).toBe('navette');
    expect(stepper.parentElement!.classList.contains('svc__side')).toBe(true);
    expect(stepper.previousElementSibling!.classList.contains('svc__price')).toBe(true);
    expect(text(stepper.querySelector('.svc__count'))).toBe('2 jours');
  });

  it('is announced: named group, labelled buttons, live value, outside the checkbox label', () => {
    store.extras.set(['navette']);
    store.chosenExtras.set([{ extra: CATALOG[1], days: 2 }]);
    const element = render().nativeElement as HTMLElement;
    const stepper = element.querySelector('.svc__days')!;
    expect(stepper.getAttribute('role')).toBe('group');
    const name = element.querySelector(`#${stepper.getAttribute('aria-labelledby')}`);
    expect(text(name)).toBe('Jours – navette');
    const buttons = stepper.querySelectorAll('button');
    expect(Array.from(buttons).map((button) => button.getAttribute('aria-label'))).toEqual([
      'Un jour de moins',
      'Un jour de plus',
    ]);
    const count = stepper.querySelector('.svc__count')!;
    expect(count.getAttribute('aria-live')).toBe('polite');
    expect(buttons[0].getAttribute('aria-controls')).toBe(count.id);
    // Le nom de la case reste celui du service : le sélecteur n'est pas dans son libellé.
    const label = element.querySelector('label[for="svc-navette"]')!;
    expect(label.contains(stepper)).toBe(false);
    expect(text(label)).toBe('navette');
  });

  it('steps by one day, and greys the buttons at the limits (focus kept: aria-disabled)', () => {
    store.extras.set(['bateau']);
    store.chosenExtras.set([{ extra: CATALOG[2], days: 1 }]);
    const fixture = render();
    const element = fixture.nativeElement as HTMLElement;
    let [less, more] = Array.from(element.querySelectorAll<HTMLButtonElement>('.svc__step'));
    expect(text(element.querySelector('.svc__count'))).toBe('1 jour');
    expect(less.getAttribute('aria-disabled')).toBe('true');
    expect(less.disabled).toBe(false);
    expect(more.hasAttribute('aria-disabled')).toBe(false);
    more.click();
    expect(store.setExtraDays).toHaveBeenLastCalledWith('bateau', 2);

    store.chosenExtras.set([{ extra: CATALOG[2], days: 3 }]);
    fixture.detectChanges();
    [less, more] = Array.from(element.querySelectorAll<HTMLButtonElement>('.svc__step'));
    expect(more.getAttribute('aria-disabled')).toBe('true');
    expect(less.hasAttribute('aria-disabled')).toBe(false);
    less.click();
    expect(store.setExtraDays).toHaveBeenLastCalledWith('bateau', 2);
  });

  it('has no stepper without dates (no days for the service)', () => {
    store.extras.set(['navette']);
    store.chosenExtras.set([{ extra: CATALOG[1], days: null }]);
    store.nights.set(0);
    const element = render().nativeElement as HTMLElement;
    expect(element.querySelector('.svc__days')).toBeNull();
    expect(element.querySelector<HTMLInputElement>('#svc-navette')!.checked).toBe(true);
  });

  it('checks the service from the card, its description and price in the description', () => {
    const element = render().nativeElement as HTMLElement;
    const input = element.querySelector<HTMLInputElement>('#svc-trf-in')!;
    expect(input.getAttribute('aria-describedby')).toBe('svcDesc-trf-in svcPrice-trf-in');
    input.click();
    expect(store.toggleExtra).toHaveBeenCalledWith('trf-in', true);
  });
});
