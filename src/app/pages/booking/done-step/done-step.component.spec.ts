import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { TEST_HOTEL_INFO, provideHotelInfo } from '../../../testing/hotel-info';
import { testQuote } from '../../../testing/stays';
import { HotelInfo } from '../../../core/data/settings/hotel-info';
import { BookingStore, DoneBooking } from '../booking.store';
import { DoneStepComponent } from './done-step.component';

describe('DoneStepComponent', () => {
  const done = signal<DoneBooking | null>(null);

  function render(value: DoneBooking, hotel: HotelInfo | null = TEST_HOTEL_INFO): HTMLElement {
    done.set(value);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHotelInfo(hotel),
        { provide: CURRENT_LANG, useValue: 'fr' },
        { provide: BookingStore, useValue: { done } },
      ],
    });
    const fixture = TestBed.createComponent(DoneStepComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const recap = (element: HTMLElement) =>
    Array.from(element.querySelectorAll('.recap > div')).map((row) =>
      [text(row.querySelector('dt')), text(row.querySelector('dd'))].join(' : '),
    );
  const text = (element: Element | null) =>
    (element?.textContent ?? '').replace(/\s+/g, ' ').trim();

  it('thanks by first name with the reference and the amount from the API', () => {
    const element = render({
      firstName: 'Awa',
      result: { ...testQuote({ amount: 435_000 }), reference: 'RY-0042', status: 'PENDING' },
    });
    expect(text(element.querySelector('h2'))).toBe('Merci, Awa');
    expect(recap(element)).toEqual(['Référence : RY-0042', 'Estimation : 435 000 FCFA']);
    const body = element.querySelector('.body')!;
    expect(body.querySelector('a[href^="tel:"]')!.textContent).toBe(TEST_HOTEL_INFO.phone.display);
    expect(body.querySelector('a[href^="mailto:"]')!.textContent).toBe(
      TEST_HOTEL_INFO.email.display,
    );
    expect(text(body)).toContain('Pour toute question :');
  });

  it('without the API settings: no phone, no e-mail, no « Pour toute question »', () => {
    const element = render(
      {
        firstName: 'Awa',
        result: { ...testQuote({ amount: 435_000 }), reference: 'RY-0042', status: 'PENDING' },
      },
      null,
    );
    const body = element.querySelector('.body')!;
    expect(body.querySelector('a')).toBeNull();
    expect(text(body)).toBe(
      'Notre équipe vérifie la disponibilité et vous confirme votre séjour par e-mail dans les plus brefs délais.',
    );
  });

  it('lists the services of the request, a per-day one with its days', () => {
    const line = (
      code: string,
      fr: string,
      billing: 'FLAT' | 'PER_DAY',
      quantity: number | null,
    ) => ({
      code,
      name: { fr, en: fr },
      billing,
      unitPrice: 25_000,
      quantity,
      amount: quantity === null ? null : quantity * 25_000,
    });
    const element = render({
      firstName: 'Awa',
      result: {
        ...testQuote({
          amount: 485_000,
          extras: [
            line('trf-in', 'Transfert aéroport', 'FLAT', 1),
            line('chauffeur', 'Voiture avec chauffeur', 'PER_DAY', 2),
          ],
        }),
        reference: 'RY-0042',
        status: 'PENDING',
      },
    });
    expect(recap(element)).toEqual([
      'Référence : RY-0042',
      'Estimation : 485 000 FCFA',
      'Services : Transfert aéroport, Voiture avec chauffeur · 2 jours',
    ]);
  });

  it('has no reference line without a reference, and says « Sur devis » without an amount', () => {
    const element = render({
      firstName: 'Awa',
      result: { ...testQuote({ amount: null }), reference: null, status: 'PENDING' },
    });
    expect(recap(element)).toEqual(['Estimation : Sur devis']);
  });
});
