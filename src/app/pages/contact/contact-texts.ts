/**
 * Textes de la page Contact qui citent un montant ou une coordonnée : bandeau « Accès » et FAQ. Les
 * montants viennent de l'API (contact-prices.ts) ; sans montant, la phrase s'en passe et renvoie
 * vers le contact. Les coordonnées viennent de HOTEL_CONTACT et HOTEL_LOCATION (seule source du
 * site). Fonctions pures, testées à part.
 */
import { HOTEL_CONTACT, HOTEL_LOCATION } from '../../core/constants/hotel.constants';
import { formatAmount } from '../../core/data/accommodation/accommodation-display';
import { Lang } from '../../core/i18n/route-paths';
import { ContactPrices } from './contact-prices';

export interface FaqItem {
  readonly question: string;
  readonly answer: string;
}

/**
 * Montant de l'API en FCFA : milliers séparés par une espace simple (comme les pages du template),
 * par une virgule en anglais.
 */
function amount(value: number, lang: Lang): string {
  return `${formatAmount(value, lang)} FCFA`;
}

/** Bandeau « Accès » : la plage, le centre-ville et la navette depuis l'aéroport. */
export function accessText(prices: ContactPrices, lang: Lang): string {
  const intro = $localize`:@@contact.access.text:À quelques mètres de la plage et à quelques minutes du centre-ville.`;
  const transfer =
    prices.transfer === null
      ? $localize`:@@contact.access.transferNoPrice:Transfert depuis l'aéroport AIBD sur demande, à réserver à l'avance avec votre numéro de vol.`
      : $localize`:@@contact.access.transfer:Transfert depuis l'aéroport AIBD sur demande : ${amount(prices.transfer, lang)}:amount: le trajet, à réserver à l'avance avec votre numéro de vol.`;
  return `${intro} ${transfer}`;
}

/** Réponse « navette » de la FAQ : montants de l'API, ou renvoi vers le contact. */
function shuttleAnswer(prices: ContactPrices, lang: Lang): string {
  const phone = HOTEL_CONTACT.phone.display;
  const sentences = [
    prices.transfer === null
      ? $localize`:@@contact.faq.shuttle.transferNoPrice:Oui, nous organisons votre transfert depuis l'aéroport AIBD.`
      : $localize`:@@contact.faq.shuttle.transfer:Oui, nous organisons votre transfert depuis l'aéroport AIBD pour ${amount(prices.transfer, lang)}:amount: le trajet.`,
    $localize`:@@contact.faq.shuttle.book:Réservez-le à l'avance avec votre numéro de vol.`,
    prices.driver === null
      ? $localize`:@@contact.faq.shuttle.driverNoPrice:Une voiture avec chauffeur est aussi disponible dans Dakar.`
      : $localize`:@@contact.faq.shuttle.driver:Une voiture avec chauffeur est aussi disponible dans Dakar, pour ${amount(prices.driver, lang)}:amount: la journée.`,
  ];
  if (prices.transfer === null || prices.driver === null) {
    sentences.push(
      $localize`:@@contact.faq.shuttle.askPrice:Pour les tarifs, contactez-nous au ${phone}:phone: ou avec le formulaire de cette page.`,
    );
  }
  return sentences.join(' ');
}

/** Phrase d'en-tête de la FAQ. */
export function faqIntro(): string {
  return $localize`:@@contact.faq.intro:Vous ne trouvez pas votre réponse ? Appelez-nous au ${HOTEL_CONTACT.phone.display}:phone: ou écrivez-nous sur WhatsApp.`;
}

/** Les 13 questions du template, dans son ordre. */
export function faqItems(prices: ContactPrices, lang: Lang): FaqItem[] {
  const phone = HOTEL_CONTACT.phone.display;
  const whatsapp = HOTEL_CONTACT.whatsapp.display;
  const street = HOTEL_LOCATION.streetAddress;
  return [
    {
      question: $localize`:@@contact.faq.book.q:Comment réserver une chambre ou un studio ?`,
      answer: $localize`:@@contact.faq.book.a:Sur notre site, en choisissant vos dates et le nombre de personnes, ou par téléphone au ${phone}:phone: et sur WhatsApp au ${whatsapp}:whatsapp:.`,
    },
    {
      question: $localize`:@@contact.faq.confirmed.q:Ma réservation est-elle confirmée tout de suite ?`,
      answer: $localize`:@@contact.faq.confirmed.a:Votre demande est enregistrée immédiatement, puis notre équipe vous confirme votre réservation par e-mail ou par téléphone.`,
    },
    {
      question: $localize`:@@contact.faq.payment.q:Quels moyens de paiement acceptez-vous ?`,
      answer: $localize`:@@contact.faq.payment.a:Aucun paiement n'est demandé en ligne. Vous réglez à votre arrivée à l'hôtel, par carte bancaire, Wave, Orange Money ou en espèces.`,
    },
    {
      question: $localize`:@@contact.faq.change.q:Comment modifier ou annuler ma réservation ?`,
      answer: $localize`:@@contact.faq.change.a:Contactez-nous par téléphone, WhatsApp ou e-mail en indiquant votre nom et vos dates : nous vous indiquerons les conditions d'annulation ou de modification.`,
    },
    {
      question: $localize`:@@contact.faq.times.q:À quelle heure peut-on arriver et partir ?`,
      answer: $localize`:@@contact.faq.times.a:Arrivée à partir de 15 h, départ avant 12 h. Notre réception est ouverte 24 h/24 : vous pouvez arriver à toute heure.`,
    },
    {
      question: $localize`:@@contact.faq.where.q:Où êtes-vous situés ?`,
      answer: $localize`:@@contact.faq.where.a:Au ${street}:street:, dans le quartier du Plateau, au cœur de Dakar.`,
    },
    {
      question: $localize`:@@contact.faq.shuttle.q:Proposez-vous une navette depuis l'aéroport ?`,
      answer: shuttleAnswer(prices, lang),
    },
    {
      question: $localize`:@@contact.faq.studio.q:Quelle différence entre une chambre et un studio ?`,
      answer: $localize`:@@contact.faq.studio.a:Nos chambres conviennent aux séjours de quelques nuits. Nos studios, avec cuisine équipée et ménage quotidien, se louent à la semaine ou au mois.`,
    },
    {
      question: $localize`:@@contact.faq.breakfast.q:Le petit-déjeuner est-il inclus ?`,
      answer: $localize`:@@contact.faq.breakfast.a:Oui, dans nos chambres. Il est servi sous forme de buffet, au restaurant ou en terrasse.`,
    },
    {
      question: $localize`:@@contact.faq.amenities.q:Quels équipements trouve-t-on dans les chambres ?`,
      answer: $localize`:@@contact.faq.amenities.a:Climatisation, Wi-Fi gratuit, TV avec VOD, coffre-fort, minibar, bureau et dressing.`,
    },
    {
      question: $localize`:@@contact.faq.restaurant.q:Le restaurant est-il ouvert à tous ?`,
      answer: $localize`:@@contact.faq.restaurant.a:Oui, il accueille aussi les visiteurs extérieurs, tous les jours de 7 h à 22 h 30. Réservez votre table par téléphone ou sur WhatsApp.`,
    },
    {
      question: $localize`:@@contact.faq.services.q:Proposez-vous un service en chambre et un pressing ?`,
      answer: $localize`:@@contact.faq.services.a:Oui, les deux sont disponibles pendant votre séjour.`,
    },
    {
      question: $localize`:@@contact.faq.event.q:Peut-on organiser un événement chez vous ?`,
      answer: $localize`:@@contact.faq.event.a:Oui, l'hôtel dispose de 3 salles équipées et insonorisées. Contactez-nous pour recevoir un devis.`,
    },
  ];
}
