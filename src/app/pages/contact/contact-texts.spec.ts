import { HOTEL_CONTACT, HOTEL_LOCATION } from '../../core/constants/hotel.constants';
import { ContactPrices, NO_PRICES } from './contact-prices';
import { accessText, faqIntro, faqItems } from './contact-texts';

/** Montants inventés : ceux du test viennent de l'« API », jamais du site. */
const PRICES: ContactPrices = { transfer: 41_000, driver: 27_000 };

const shuttle = (prices = PRICES, lang: 'fr' | 'en' = 'fr') =>
  faqItems(prices, lang).find((item) => item.question.includes('navette'))!.answer;

describe('contact texts', () => {
  it('lists the 13 template questions, in order', () => {
    const items = faqItems(PRICES, 'fr');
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
        `Pour les tarifs, contactez-nous au ${HOTEL_CONTACT.phone.display} ou avec le formulaire de cette page.`,
    );
    expect(accessText(NO_PRICES, 'fr')).not.toContain('FCFA');
    expect(accessText(NO_PRICES, 'fr')).toContain('à réserver à l');
  });

  it('points to the contact when only one amount is missing', () => {
    const answer = shuttle({ transfer: 41_000, driver: null });
    expect(answer).toContain('41 000 FCFA le trajet');
    expect(answer).not.toContain('la journée');
    expect(answer).toContain('Pour les tarifs, contactez-nous');
  });

  it('takes the phone and address from the hotel constants', () => {
    expect(faqIntro()).toContain(HOTEL_CONTACT.phone.display);
    const where = faqItems(PRICES, 'fr')[5].answer;
    expect(where).toContain(HOTEL_LOCATION.streetAddress);
  });
});
