import { ExtraPrices, NO_PRICES } from '../../core/data/extra/extra-prices';
import { HotelInfo } from '../../core/data/settings/hotel-info';
import { TEST_HOTEL_INFO } from '../../testing/hotel-info';
import { accessText, faqIntro, faqItems } from './contact-texts';

/** Montants inventés : ceux du test viennent de l'« API », jamais du site. */
const PRICES: ExtraPrices = { transfer: 41_000, driver: 27_000, extraBed: 23_000 };
const HOTEL = TEST_HOTEL_INFO;

const shuttle = (prices = PRICES, lang: 'fr' | 'en' = 'fr', hotel: HotelInfo | null = HOTEL) =>
  faqItems(prices, hotel, lang).find((item) => item.question.includes('navette'))!.answer;

describe('contact texts', () => {
  it('lists the 13 template questions, in order', () => {
    const items = faqItems(PRICES, HOTEL, 'fr');
    expect(items).toHaveLength(13);
    expect(items[0].question).toBe('Comment réserver une chambre ou un studio ?');
    expect(items[6].question).toBe("Proposez-vous une navette depuis l'aéroport ?");
    expect(items[12].question).toBe('Peut-on organiser un événement chez vous ?');
  });

  it('quotes the API amounts in the shuttle answer and the access banner', () => {
    expect(shuttle()).toBe(
      "Oui, nous organisons votre transfert depuis l'aéroport AIBD pour 41 000 FCFA le trajet. " +
        "Réservez-le à l'avance avec votre numéro de vol. " +
        'Une voiture avec chauffeur est aussi disponible dans Dakar, pour 27 000 FCFA la journée.',
    );
    expect(accessText(PRICES, 'fr')).toContain(
      "Transfert depuis l'aéroport AIBD sur demande : 41 000 FCFA le trajet",
    );
    expect(shuttle(PRICES, 'en')).toContain('41,000 FCFA');
  });

  it('answers without any amount, and points to the contact, when the API gives none', () => {
    const answer = shuttle(NO_PRICES);
    expect(answer).not.toMatch(/\d{2}[\s,]?000|FCFA/);
    expect(answer).toBe(
      "Oui, nous organisons votre transfert depuis l'aéroport AIBD. " +
        "Réservez-le à l'avance avec votre numéro de vol. " +
        'Une voiture avec chauffeur est aussi disponible dans Dakar. ' +
        `Pour les tarifs, contactez-nous au ${HOTEL.phone.display} ou avec le formulaire de cette page.`,
    );
    expect(accessText(NO_PRICES, 'fr')).not.toContain('FCFA');
    expect(accessText(NO_PRICES, 'fr')).toContain('à réserver à l');
  });

  it('points to the contact when only one amount is missing', () => {
    const answer = shuttle({ transfer: 41_000, driver: null, extraBed: null });
    expect(answer).toContain('41 000 FCFA le trajet');
    expect(answer).not.toContain('la journée');
    expect(answer).toContain('Pour les tarifs, contactez-nous');
  });

  it('takes the phone, WhatsApp, address and hours from the API settings', () => {
    expect(faqIntro(HOTEL)).toBe(
      `Vous ne trouvez pas votre réponse ? Appelez-nous au ${HOTEL.phone.display} ou écrivez-nous sur WhatsApp.`,
    );
    const items = faqItems(PRICES, HOTEL, 'fr');
    expect(items[0].answer).toContain(`par téléphone au ${HOTEL.phone.display}`);
    expect(items[0].answer).toContain(`sur WhatsApp au ${HOTEL.whatsapp!.display}`);
    expect(items[4].answer).toMatch(
      /^Arrivée à partir de 14\u00a0h\u00a030, départ avant 11\u00a0h\./,
    );
    expect(items[5].answer).toContain(`Au ${HOTEL.addressLines[0]},`);
    // Les tests tournent sur les textes français : seule la forme des heures change en anglais.
    expect(faqItems(PRICES, HOTEL, 'en')[4].answer).toContain('2:30\u00a0pm');
    expect(faqItems(PRICES, HOTEL, 'en')[4].answer).toContain('11\u00a0am');
  });

  it('without WhatsApp: phone only', () => {
    const hotel = { ...HOTEL, whatsapp: null };
    expect(faqIntro(hotel)).toBe(
      `Vous ne trouvez pas votre réponse ? Appelez-nous au ${HOTEL.phone.display} ou écrivez-nous avec le formulaire de cette page.`,
    );
    expect(faqItems(PRICES, hotel, 'fr')[0].answer).toBe(
      `Sur notre site, en choisissant vos dates et le nombre de personnes, ou par téléphone au ${HOTEL.phone.display}.`,
    );
  });

  it('without the API settings: no phone, address or hours, never a made-up value', () => {
    const items = faqItems(NO_PRICES, null, 'fr');
    const all = [faqIntro(null), ...items.map((item) => item.answer)].join(' ');
    for (const value of [
      HOTEL.phone.display,
      HOTEL.whatsapp!.display,
      HOTEL.email.display,
      HOTEL.addressLines[0],
    ]) {
      expect(all).not.toContain(value);
    }
    expect(all).not.toMatch(/\+\d|@|à partir de \d/);
    expect(faqIntro(null)).toBe(
      'Vous ne trouvez pas votre réponse ? Écrivez-nous avec le formulaire de cette page.',
    );
    expect(items[0].answer).toBe(
      'Sur notre site, en choisissant vos dates et le nombre de personnes, ou avec le formulaire de cette page.',
    );
    expect(items[4].answer).toBe(
      'Notre réception est ouverte 24 h/24 : vous pouvez arriver à toute heure.',
    );
    expect(items[5].answer).toBe('Dans le quartier du Plateau, au cœur de Dakar.');
    expect(shuttle(NO_PRICES, 'fr', null)).toContain(
      'Pour les tarifs, contactez-nous avec le formulaire de cette page.',
    );
  });
});
