import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ExtraPrices, NO_PRICES } from '../../../core/data/extra/extra-prices';
import { HotelInfo } from '../../../core/data/settings/hotel-info';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { TEST_HOTEL_INFO, provideHotelInfo } from '../../../testing/hotel-info';
import { TermsComponent, servicePriceLines } from './terms.component';

/** Montants inventés : ceux du test viennent de l'« API », jamais du site. */
const PRICES: ExtraPrices = { transfer: 41_000, driver: 27_000, extraBed: 23_000 };

function render(prices: ExtraPrices, hotel: HotelInfo | null): HTMLElement {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: CURRENT_LANG, useValue: 'fr' },
      { provide: ActivatedRoute, useValue: { data: of({ prices }) } },
      provideHotelInfo(hotel),
    ],
  });
  const fixture = TestBed.createComponent(TermsComponent);
  fixture.detectChanges();
  return fixture.nativeElement;
}

const items = (page: HTMLElement, section: string) =>
  Array.from(page.querySelectorAll(`#${section} li, #${section} p`)).map((item) =>
    item.textContent!.replace(/\s+/g, ' ').trim(),
  );

describe('TermsComponent', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('quotes the extras prices of the API', () => {
    expect(servicePriceLines(PRICES, 'fr')).toEqual([
      'Navette aéroport (AIBD) : 41 000 FCFA par trajet (aller simple) et par chambre, sur réservation.',
      'Voiture avec chauffeur dans Dakar : 27 000 FCFA par jour.',
      'Lit supplémentaire : 23 000 FCFA par nuit.',
    ]);
    expect(servicePriceLines(PRICES, 'en')[0]).toContain('41,000 FCFA');
  });

  it('without the API prices: the same services, without any amount', () => {
    const lines = servicePriceLines(NO_PRICES, 'fr');
    expect(lines).toEqual([
      'Navette aéroport (AIBD) : sur réservation, tarif communiqué sur demande.',
      'Voiture avec chauffeur dans Dakar : tarif à la journée communiqué sur demande.',
      'Lit supplémentaire : tarif à la nuit communiqué sur demande.',
    ]);
    expect(servicePriceLines({ ...PRICES, driver: null }, 'fr')[1]).not.toMatch(/\d/);
  });

  it('shows the hours, the coordinates and the prices of the API', () => {
    const page = render(PRICES, TEST_HOTEL_INFO);
    expect(items(page, 's4').slice(0, 2)).toEqual([
      'Arrivée : à partir de 14h30.',
      'Départ : avant 11h00.',
    ]);
    expect(items(page, 's5')[1]).toBe(
      'Pour annuler ou modifier une réservation, contactez-nous le plus tôt possible à contact@example.com ou au +221 30 123 45 67.',
    );
    expect(items(page, 's6').slice(0, 3)).toEqual(servicePriceLines(PRICES, 'fr'));
    expect(items(page, 's8')[0]).toBe(
      'Hôtel Rysara – 1, Rue de l’Essai, Quartier Test, Ville Test, Sénégal' +
        'Téléphone : +221 30 123 45 67 – WhatsApp : +221 70 123 45 68 E-mail : contact@example.com',
    );
    expect(page.querySelector('#s8 a[href="mailto:contact@example.com"]')).not.toBeNull();
  });

  it('without an answer from the API: no hours, no coordinates, no amount, a link to Contact', () => {
    const page = render(NO_PRICES, null);
    expect(items(page, 's4')[0]).toMatch(/^Une arrivée anticipée/);
    expect(items(page, 's5')[1]).toBe(
      'Pour annuler ou modifier une réservation, contactez-nous le plus tôt possible depuis la page Contact.',
    );
    expect(items(page, 's8')).toEqual(['Écrivez-nous depuis la page Contact.']);
    expect(page.querySelector('a[href^="tel:"], a[href^="mailto:"]')).toBeNull();
    // « francs CFA (FCFA) » reste : c'est la monnaie, pas un montant.
    expect(page.textContent).not.toMatch(/\d\s?FCFA|\+\d|@/);
  });
});
