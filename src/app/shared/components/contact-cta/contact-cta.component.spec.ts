import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HotelInfo } from '../../../core/data/settings/hotel-info';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { TEST_HOTEL_INFO, provideHotelInfo } from '../../../testing/hotel-info';
import { ContactCtaComponent } from './contact-cta.component';

function setup(hotel: HotelInfo | null): void {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: CURRENT_LANG, useValue: 'fr' },
      provideHotelInfo(hotel),
    ],
  });
}

function contactCta(hotel: HotelInfo | null): HTMLElement {
  setup(hotel);
  const fixture = TestBed.createComponent(ContactCtaComponent);
  fixture.componentRef.setInput('image', '/assets/test.webp');
  fixture.componentRef.setInput('imageAlt', 'Photo');
  fixture.componentRef.setInput('kicker', 'Accroche');
  fixture.componentRef.setInput('heading', 'Titre');
  fixture.componentRef.setInput('text', 'Texte');
  fixture.componentRef.setInput('action', { label: 'Réserver', route: 'booking' });
  fixture.detectChanges();
  return fixture.nativeElement;
}

const text = (element: Element | null) => (element?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('ContactCtaComponent', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the phone and WhatsApp of the API, or neither', () => {
    let block = contactCta(TEST_HOTEL_INFO);
    expect(text(block.querySelector('.cta2__contacts'))).toBe(
      'Téléphone+221 30 123 45 67WhatsApp+221 70 123 45 68',
    );
    TestBed.resetTestingModule();
    block = contactCta({ ...TEST_HOTEL_INFO, whatsapp: null });
    expect(block.querySelectorAll('.cta2__contacts li')).toHaveLength(1);
    TestBed.resetTestingModule();
    block = contactCta(null);
    expect(block.querySelector('.cta2__contacts')).toBeNull();
    expect(block.querySelector('a.btn')!.textContent).toBe('Réserver');
  });
});
