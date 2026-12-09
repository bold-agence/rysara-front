import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { EMPTY_DETAILS, GuestDetails, GuestField } from '../booking-details';
import { BookingStore, DetailsCheck } from '../booking.store';
import { DetailsStepComponent } from './details-step.component';

describe('DetailsStepComponent', () => {
  const store = {
    details: signal<GuestDetails>(EMPTY_DETAILS),
    termsAccepted: signal(false),
    honeypot: signal(''),
    fieldErrors: signal<Partial<Record<GuestField, string>>>({}),
    detailsMessage: signal(''),
    setDetail: vi.fn(),
    setTermsAccepted: vi.fn(),
    setHoneypot: vi.fn(),
    checkDetails: vi.fn<() => DetailsCheck>(),
    goTo: vi.fn(),
  };

  function render(): HTMLElement {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: CURRENT_LANG, useValue: 'fr' },
        { provide: BookingStore, useValue: store },
      ],
    });
    const fixture = TestBed.createComponent(DetailsStepComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  afterEach(() => {
    document.body.replaceChildren();
    vi.clearAllMocks();
    store.fieldErrors.set({});
  });

  it('has the template form: labelled fields, hidden trap, terms in a new tab', () => {
    const element = render();
    for (const id of ['rsFirst', 'rsLast', 'rsMail', 'rsTel', 'rsCountry', 'rsTime', 'rsMsg']) {
      expect(element.querySelector(`label[for="${id}"]`), id).not.toBeNull();
    }
    const trap = element.querySelector<HTMLInputElement>('#rsHp')!;
    expect(trap.tabIndex).toBe(-1);
    expect(trap.getAttribute('aria-hidden')).toBe('true');
    const links = Array.from(element.querySelectorAll<HTMLAnchorElement>('.rcheck a'));
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/conditions-generales',
      '/politique-de-confidentialite',
    ]);
    expect(links.every((link) => link.target === '_blank' && link.rel === 'noopener')).toBe(true);
    expect(element.querySelector<HTMLSelectElement>('#rsTime')!.options[1].value).toBe(
      'Avant 12 h',
    );
  });

  it('passes what is typed to the store', () => {
    const element = render();
    const input = element.querySelector<HTMLInputElement>('#rsMail')!;
    input.value = 'awa@example.com';
    input.dispatchEvent(new Event('input'));
    expect(store.setDetail).toHaveBeenCalledWith('email', 'awa@example.com');
  });

  it('goes to the review when the details are right, else focuses what to fix', () => {
    const element = render();
    const next = element.querySelectorAll<HTMLButtonElement>('.res-actions button')[1];

    store.checkDetails.mockReturnValue('phone');
    next.click();
    expect(document.activeElement?.id).toBe('rsTel');
    expect(store.goTo).not.toHaveBeenCalled();

    store.checkDetails.mockReturnValue('terms');
    next.click();
    expect(document.activeElement?.id).toBe('rsCgv');

    store.checkDetails.mockReturnValue('ok');
    next.click();
    expect(store.goTo).toHaveBeenCalledWith('review');
  });

  it('marks the refused fields for assistive technologies', () => {
    store.fieldErrors.set({ email: 'INVALID_EMAIL' });
    const element = render();
    const input = element.querySelector<HTMLInputElement>('#rsMail')!;
    expect(input.closest('.rf')!.classList.contains('invalid')).toBe(true);
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe('rsErr3');
    expect(element.querySelector('#rsFirst')!.getAttribute('aria-invalid')).toBeNull();
  });
});
