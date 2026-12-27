import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HotelInfo } from '../../core/data/settings/hotel-info';
import { CURRENT_LANG } from '../../core/i18n/current-lang';
import { TEST_HOTEL_INFO, provideHotelInfo } from '../../testing/hotel-info';
import { ServiceUnavailableComponent } from './service-unavailable.component';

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

const text = (element: Element | null) => (element?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('ServiceUnavailableComponent', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('503 page: « appelez-nous » only with the API phone', () => {
    setup(TEST_HOTEL_INFO);
    let fixture = TestBed.createComponent(ServiceUnavailableComponent);
    fixture.detectChanges();
    expect(text(fixture.nativeElement.querySelector('.res-simple .body'))).toBe(
      'Cette page ne peut pas être affichée pour le moment. Réessayez dans quelques instants, ou appelez-nous au +221 30 123 45 67.',
    );
    TestBed.resetTestingModule();
    setup(null);
    fixture = TestBed.createComponent(ServiceUnavailableComponent);
    fixture.detectChanges();
    expect(text(fixture.nativeElement.querySelector('.res-simple .body'))).toBe(
      'Cette page ne peut pas être affichée pour le moment. Réessayez dans quelques instants.',
    );
  });
});
