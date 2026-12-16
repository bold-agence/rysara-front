import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { testRoom } from '../../../testing/accommodations';
import { testQuote } from '../../../testing/stays';
import { DEFAULT_SEARCH } from '../../../core/booking/booking-query';
import { Extra } from '../../../core/data/extra/extra.model';
import { EMPTY_DETAILS } from '../booking-details';
import { BookingStore, ChosenExtra, Estimate } from '../booking.store';
import { ReviewStepComponent } from './review-step.component';

/** Espace fine insécable (groupes de milliers). */
const N = '\u202f';

const ESTIMATE: Estimate = { text: '795 000 FCFA', amount: 795_000, pending: false, quote: null };

/** Ligne de service d'un devis : chiffrée, ou sans montant (sur demande). */
const line = (code: string, amount: number | null) => ({
  code,
  name: { fr: code, en: code },
  billing: 'FLAT' as const,
  unitPrice: amount,
  quantity: 1,
  amount,
});

describe('ReviewStepComponent', () => {
  const sending = signal(false);
  const send = vi.fn();
  const store = {
    search: signal({
      ...DEFAULT_SEARCH,
      checkIn: '2030-03-12',
      checkOut: '2030-03-15',
      rooms: 2,
      accommodation: 'standard',
    }),
    details: signal({
      ...EMPTY_DETAILS,
      firstName: 'Awa',
      lastName: 'Test',
      email: 'awa.test@example.com',
      phone: '+221 70 000 00 00',
      arrivalTime: '15 h – 18 h',
      message: 'Arrivée tardive',
    }),
    selected: signal(testRoom({ slug: 'standard', name: { fr: 'Standard', en: 'Standard' } })),
    estimate: signal<Estimate | null>(ESTIMATE),
    availabilityForPrices: signal(null),
    chosenExtras: signal<readonly ChosenExtra[]>([]),
    nights: signal(3),
    reviewMessage: signal(''),
    sending,
    send,
    goTo: vi.fn(),
  };

  const extra = (code: string, name: string, billing: Extra['billing']): Extra => ({
    code,
    name: { fr: name, en: name },
    description: { fr: '', en: '' },
    price: 25_000,
    billing,
    onRequest: false,
  });

  beforeEach(() => {
    store.chosenExtras.set([]);
    store.estimate.set(ESTIMATE);
  });

  /** Valeur de la ligne Estimation : [total, détail en dessous ou null]. */
  const estimateCell = (element: HTMLElement) => {
    const cell = element.querySelectorAll('.recap > div')[1].querySelector('dd')!;
    const sub = cell.querySelector('.recap__sub');
    const total = Array.from(cell.childNodes)
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent)
      .join('')
      .trim();
    return [total, sub ? sub.textContent!.trim() : null];
  };

  function render() {
    TestBed.configureTestingModule({
      providers: [
        { provide: CURRENT_LANG, useValue: 'fr' },
        { provide: BookingStore, useValue: store },
      ],
    });
    const fixture = TestBed.createComponent(ReviewStepComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('lists the request like the template recap', () => {
    const element = render().nativeElement as HTMLElement;
    const rows = Array.from(element.querySelectorAll('.recap > div')).map((row) => [
      row.querySelector('dt')!.textContent,
      row.querySelector('dd')!.textContent!.trim(),
    ]);
    expect(rows.map(([label]) => label)).toEqual([
      'Hébergement',
      'Estimation',
      'Arrivée',
      'Départ',
      'Invités',
      "Heure d'arrivée",
      'Nom',
      'Téléphone',
      'E-mail',
      'Pays',
      'Demandes particulières',
    ]);
    expect(rows[0][1]).toBe('Standard × 2');
    expect(rows[1][1]).toBe('795 000 FCFA');
    expect(rows[5][1]).toBe('15 h – 18 h');
    expect(rows[6][1]).toBe('Awa Test');
    expect(rows[9][1]).toBe('–');
    expect(element.querySelector('.recap > div:last-child')!.classList.contains('full')).toBe(true);
  });

  it('shows the total alone, then « Hébergement … · Services … » from the API amounts', () => {
    store.estimate.set({
      text: `555${N}000${N}FCFA`,
      amount: 555_000,
      pending: false,
      quote: testQuote({
        roomCount: 2,
        accommodationAmount: 530_000,
        amount: 555_000,
        extrasAmount: 25_000,
        extras: [line('chauffeur', 25_000), line('pressing', null)],
      }),
    });
    expect(estimateCell(render().nativeElement as HTMLElement)).toEqual([
      `555${N}000${N}FCFA`,
      `Hébergement 530${N}000 · Services 25${N}000`,
    ]);
  });

  it('has no line below without a priced service, or before the API gives extrasAmount', () => {
    const quote = testQuote({ accommodationAmount: 397_500, amount: 397_500, extrasAmount: 0 });
    store.estimate.set({
      text: `397${N}500${N}FCFA`,
      amount: 397_500,
      pending: false,
      quote: { ...quote, extras: [line('pressing', null)] },
    });
    expect(estimateCell(render().nativeElement as HTMLElement)).toEqual([
      `397${N}500${N}FCFA`,
      null,
    ]);

    TestBed.resetTestingModule();
    const withoutField = testQuote({ amount: 432_500, extras: [line('trf-in', 35_000)] });
    store.estimate.set({
      text: `432${N}500${N}FCFA`,
      amount: 432_500,
      pending: false,
      quote: withoutField,
    });
    expect(estimateCell(render().nativeElement as HTMLElement)).toEqual([
      `432${N}500${N}FCFA`,
      null,
    ]);
  });

  it('keeps the former text for a stay on quote', () => {
    store.estimate.set({
      text: 'Sur devis',
      amount: null,
      pending: false,
      quote: testQuote({
        accommodationAmount: null,
        amount: null,
        extras: [line('trf-in', 35_000)],
      }),
    });
    expect(estimateCell(render().nativeElement as HTMLElement)).toEqual([
      'Sur devis · services compris',
      null,
    ]);
  });

  it('lists the services after the arrival time, a per-day one with its days', () => {
    store.chosenExtras.set([
      { extra: extra('trf-in', 'Transfert aéroport', 'FLAT'), days: null },
      { extra: extra('chauffeur', 'Voiture avec chauffeur', 'PER_DAY'), days: 2 },
    ]);
    const element = render().nativeElement as HTMLElement;
    const rows = Array.from(element.querySelectorAll('.recap > div'));
    const labels = rows.map((row) => row.querySelector('dt')!.textContent);
    const index = labels.indexOf('Services');
    expect(labels[index - 1]).toBe("Heure d'arrivée");
    expect(rows[index].querySelector('dd')!.textContent!.trim()).toBe(
      'Transfert aéroport, Voiture avec chauffeur · 2 jours',
    );
    expect(rows[index].classList.contains('full')).toBe(true);
  });

  it('sends on click, and locks both buttons while sending', () => {
    const fixture = render();
    const element = fixture.nativeElement as HTMLElement;
    const button = element.querySelector<HTMLButtonElement>('#rsSend')!;
    button.click();
    expect(send).toHaveBeenCalledTimes(1);

    sending.set(true);
    fixture.detectChanges();
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.textContent!.trim()).toBe('Envoi…');
    expect(element.querySelector<HTMLButtonElement>('.res-actions .link')!.disabled).toBe(true);
  });
});
