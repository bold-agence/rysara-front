import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { HOTEL_CONTACT } from '../../core/constants/hotel.constants';
import { MessageService } from '../../core/data/message/message.service';
import { CURRENT_LANG } from '../../core/i18n/current-lang';
import { ContactComponent } from './contact.component';
import { ContactPrices, NO_PRICES } from './contact-prices';

function render(prices: ContactPrices): HTMLElement {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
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

  it('shows the hotel details from the constants, the form and the 13 questions', () => {
    const page = render({ transfer: 41_000, driver: 27_000 });
    const details = Array.from(page.querySelectorAll('.cinfo dd')).map((dd) =>
      dd.textContent!.replace(/\s+/g, ' ').trim(),
    );
    expect(details[0]).toBe(HOTEL_CONTACT.phone.display);
    expect(details[2]).toBe(HOTEL_CONTACT.email.display);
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
    const page = render({ transfer: 41_000, driver: 27_000 });
    expect(shuttleAnswer(page)).toContain('41 000 FCFA le trajet');
    expect(shuttleAnswer(page)).toContain('27 000 FCFA la journée');
    expect(text(page, '#acces')).toContain('41 000 FCFA le trajet');
  });

  it('shows no amount, and points to the contact, when the API gives none', () => {
    const page = render(NO_PRICES);
    expect(shuttleAnswer(page)).not.toContain('FCFA');
    expect(shuttleAnswer(page)).toContain(
      `Pour les tarifs, contactez-nous au ${HOTEL_CONTACT.phone.display} ou avec le formulaire de cette page.`,
    );
    expect(text(page, '#acces')).not.toContain('FCFA');
    expect(page.textContent).not.toMatch(/FCFA/);
  });
});
