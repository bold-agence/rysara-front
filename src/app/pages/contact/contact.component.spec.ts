import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { HotelInfo } from '../../core/data/settings/hotel-info';
import { TEST_HOTEL_INFO, provideHotelInfo } from '../../testing/hotel-info';
import { MessageService } from '../../core/data/message/message.service';
import { CURRENT_LANG } from '../../core/i18n/current-lang';
import { ContactComponent } from './contact.component';
import { ExtraPrices, NO_PRICES } from '../../core/data/extra/extra-prices';

const PRICES: ExtraPrices = { transfer: 41_000, driver: 27_000, extraBed: 23_000 };
const HOTEL = TEST_HOTEL_INFO;

function render(prices: ExtraPrices, hotel: HotelInfo | null = HOTEL): HTMLElement {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHotelInfo(hotel),
      { provide: CURRENT_LANG, useValue: 'fr' },
      { provide: MessageService, useValue: { send: vi.fn() } },
      {
        provide: ActivatedRoute,
        useValue: { data: of({ prices }), queryParamMap: of(convertToParamMap({})) },
      },
    ],
  });
  const fixture = TestBed.createComponent(ContactComponent);
  fixture.detectChanges();
  return fixture.nativeElement;
}

const text = (root: HTMLElement, selector: string) =>
  root.querySelector(selector)!.textContent!.replace(/\s+/g, ' ').trim();

const shuttleAnswer = (root: HTMLElement) =>
  Array.from(root.querySelectorAll('.faq__item'))
    .find((item) => item.querySelector('summary')!.textContent!.includes('navette'))!
    .querySelector('.faq__a')!
    .textContent!.trim();

describe('ContactComponent', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the hotel details from the API, the form and the 13 questions', () => {
    const page = render(PRICES);
    const details = Array.from(page.querySelectorAll('.cinfo dd')).map((dd) =>
      dd.textContent!.replace(/\s+/g, ' ').trim(),
    );
    expect(details).toEqual([
      HOTEL.phone.display,
      HOTEL.whatsapp!.display,
      HOTEL.email.display,
      HOTEL.addressLines.join(' '),
    ]);
    expect(page.querySelector('.cinfo a[href^="tel:"]')!.getAttribute('href')).toBe(
      'tel:+221301234567',
    );
    expect(page.querySelector('.cinfo a[href^="https://wa.me/"]')!.getAttribute('href')).toBe(
      'https://wa.me/221701234568',
    );
    expect(page.querySelector('.cinfo dd br')).not.toBeNull();
    const hours = Array.from(page.querySelectorAll('.hours li')).map((li) =>
      li.textContent!.replace(/\s+/g, ' ').trim(),
    );
    expect(hours).toEqual([
      'Réception24 h/24',
      'Arrivéeà partir de 14 h 30',
      'Départavant 11 h',
      'Restaurant7 h – 22 h 30',
    ]);
    expect(page.querySelector('#acces .label')!.textContent!.trim()).toBe(
      '1, Rue de l’Essai · Quartier Test',
    );
    expect(page.querySelector('form.cform#contactForm')).not.toBeNull();
    // Ancre des liens « Demander un devis » : l'enveloppe du formulaire, sans effet d'apparition.
    const anchor = page.querySelector('#formulaire')!;
    expect(anchor.hasAttribute('data-arrival-focus')).toBe(true);
    expect(anchor.classList.contains('reveal')).toBe(false);
    expect(anchor.querySelector('form#contactForm')).not.toBeNull();
    const items = page.querySelectorAll<HTMLDetailsElement>('details.faq__item');
    expect(items).toHaveLength(13);
    expect(Array.from(items).every((item) => item.getAttribute('name') === 'faq')).toBe(true);
    expect(page.querySelector('#faq')).not.toBeNull();
  });

  it('quotes the amounts read from the API', () => {
    const page = render(PRICES);
    expect(shuttleAnswer(page)).toContain('41 000 FCFA le trajet');
    expect(shuttleAnswer(page)).toContain('27 000 FCFA la journée');
    expect(text(page, '#acces')).toContain('41 000 FCFA le trajet');
  });

  it('shows no amount, and points to the contact, when the API gives none', () => {
    const page = render(NO_PRICES);
    expect(shuttleAnswer(page)).not.toContain('FCFA');
    expect(shuttleAnswer(page)).toContain(
      `Pour les tarifs, contactez-nous au ${HOTEL.phone.display} ou avec le formulaire de cette page.`,
    );
    expect(text(page, '#acces')).not.toContain('FCFA');
    expect(page.textContent).not.toMatch(/FCFA/);
  });

  it('without the API settings: no details, no check-in or check-out time, never a made-up value', () => {
    const page = render(NO_PRICES, null);
    expect(page.querySelector('.cinfo')).toBeNull();
    const hours = Array.from(page.querySelectorAll('.hours li b')).map((b) => b.textContent);
    expect(hours).toEqual(['Réception', 'Restaurant']);
    expect(page.querySelector('a[href^="tel:"], a[href^="mailto:"], a[href*="wa.me"]')).toBeNull();
    expect(page.textContent).not.toMatch(/\+221|@/);
    expect(page.querySelector('form.cform#contactForm')).not.toBeNull();
    expect(shuttleAnswer(page)).toContain(
      'Pour les tarifs, contactez-nous avec le formulaire de cette page.',
    );
  });
});
