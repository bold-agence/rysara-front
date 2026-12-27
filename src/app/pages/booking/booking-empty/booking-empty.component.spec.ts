import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HotelInfo } from '../../../core/data/settings/hotel-info';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { TEST_HOTEL_INFO, provideHotelInfo } from '../../../testing/hotel-info';
import { BookingEmptyComponent } from './booking-empty.component';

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

describe('BookingEmptyComponent', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('empty booking list: « Appeler l’hôtel » only with the API phone', () => {
    setup(TEST_HOTEL_INFO);
    let fixture = TestBed.createComponent(BookingEmptyComponent);
    fixture.componentRef.setInput('reason', 'full');
    fixture.detectChanges();
    const call = fixture.nativeElement.querySelector('a[href^="tel:"]');
    expect(call.getAttribute('href')).toBe('tel:+221301234567');
    expect(text(call)).toBe("Appeler l'hôtel · +221 30 123 45 67");
    TestBed.resetTestingModule();
    setup(null);
    fixture = TestBed.createComponent(BookingEmptyComponent);
    fixture.componentRef.setInput('reason', 'full');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('a')).toBeNull();
  });
});
