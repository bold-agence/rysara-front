import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { testRoom } from '../../../testing/accommodations';
import { DEFAULT_SEARCH } from '../../../core/booking/booking-query';
import { EMPTY_DETAILS } from '../booking-details';
import { BookingStore, Estimate } from '../booking.store';
import { ReviewStepComponent } from './review-step.component';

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
    estimate: signal<Estimate | null>({ text: '795 000 FCFA', pending: false, quote: null }),
    availabilityForPrices: signal(null),
    nights: signal(3),
    reviewMessage: signal(''),
    sending,
    send,
    goTo: vi.fn(),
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
      row.querySelector('dd')!.textContent,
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
