import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HotelInfo } from '../../core/data/settings/hotel-info';
import { CURRENT_LANG } from '../../core/i18n/current-lang';
import { TEST_HOTEL_INFO, provideHotelInfo } from '../../testing/hotel-info';
import { FooterComponent } from './footer.component';

function render(hotel: HotelInfo | null): HTMLElement {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: CURRENT_LANG, useValue: 'fr' },
      provideHotelInfo(hotel),
    ],
  });
  const fixture = TestBed.createComponent(FooterComponent);
  fixture.detectChanges();
  return fixture.nativeElement;
}

const socialLabels = (footer: HTMLElement) =>
  Array.from(footer.querySelectorAll('.footer__top a[target="_blank"]')).map(
    (link) => link.textContent,
  );

describe('FooterComponent', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the address, phone, e-mail and WhatsApp link of the API', () => {
    const footer = render(TEST_HOTEL_INFO);
    const top = footer.querySelector('.footer__top > div')!;
    expect(top.textContent).toContain('1, Rue de l’Essai · Quartier Test, Ville Test');
    expect(top.querySelector('a[href="tel:+221301234567"]')!.textContent).toBe('+221 30 123 45 67');
    expect(top.querySelector('a[href="mailto:contact@example.com"]')).not.toBeNull();
    expect(socialLabels(footer)).toEqual(['Instagram', 'Facebook', 'Tripadvisor', 'WhatsApp']);
    expect(footer.querySelector('a[href="https://wa.me/221701234568"]')).not.toBeNull();
  });

  it('without the API settings: no coordinates and no WhatsApp link', () => {
    const footer = render(null);
    expect(
      footer.querySelector('a[href^="tel:"], a[href^="mailto:"], a[href*="wa.me"]'),
    ).toBeNull();
    expect(footer.querySelector('.footer__top > div')!.querySelectorAll('p')).toHaveLength(0);
    expect(socialLabels(footer)).toEqual(['Instagram', 'Facebook', 'Tripadvisor']);
  });
});
