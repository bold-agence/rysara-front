import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HotelInfo } from '../../../core/data/settings/hotel-info';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { TEST_HOTEL_INFO, provideHotelInfo } from '../../../testing/hotel-info';
import { PrivacyPolicyComponent } from '../privacy-policy/privacy-policy.component';
import { LegalNoticeComponent } from './legal-notice.component';

function render<T>(component: new () => T, hotel: HotelInfo | null): HTMLElement {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: CURRENT_LANG, useValue: 'fr' },
      provideHotelInfo(hotel),
    ],
  });
  const fixture = TestBed.createComponent(component);
  fixture.detectChanges();
  return fixture.nativeElement;
}

const lines = (page: HTMLElement, selector: string) =>
  Array.from(page.querySelectorAll(selector)).map((item) =>
    item.textContent!.replace(/\s+/g, ' ').trim(),
  );

describe('legal pages', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('legal notice: address, phone, WhatsApp and e-mail of the API', () => {
    const page = render(LegalNoticeComponent, TEST_HOTEL_INFO);
    const editor = lines(page, '#s1 li');
    expect(editor).toContain(
      'Siège social : 1, Rue de l’Essai, Quartier Test, Ville Test, Sénégal',
    );
    expect(editor).toContain('Téléphone : +221 30 123 45 67');
    expect(editor).toContain('WhatsApp : +221 70 123 45 68');
    expect(editor).toContain('E-mail : contact@example.com');
    expect(page.querySelector('#s1 a[href="mailto:contact@example.com"]')).not.toBeNull();
  });

  it('legal notice without the API: company details only', () => {
    const page = render(LegalNoticeComponent, null);
    const editor = lines(page, '#s1 li').join(' | ');
    expect(editor).toContain('Raison sociale');
    expect(editor).not.toMatch(/Siège social|Téléphone|WhatsApp|E-mail/);
  });

  it('privacy policy: coordinates of the API, or a link to Contact without them', () => {
    let page = render(PrivacyPolicyComponent, TEST_HOTEL_INFO);
    expect(lines(page, '#s1 p')[0]).toContain(
      '1, Rue de l’Essai, Quartier Test, Ville Test, Sénégal',
    );
    expect(lines(page, '#s1 p')[0]).toContain('Téléphone : +221 30 123 45 67');
    expect(lines(page, '#s8 p').join(' ')).toContain('écrivez-nous à contact@example.com');

    TestBed.resetTestingModule();
    page = render(PrivacyPolicyComponent, null);
    expect(lines(page, '#s1 p')[0]).toBe(
      'Rysara Hotels SARL, représentée par sa gérante, Madame Ryana DALLANK',
    );
    expect(lines(page, '#s8 p').join(' ')).toContain('écrivez-nous depuis la page Contact');
    expect(page.querySelector('a[href^="mailto:"]')).toBeNull();
  });
});
