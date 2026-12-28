/**
 * Coordonnées et horaires de l'hôtel tels que le site les affiche, construits depuis les paramètres
 * publics de l'API (GET /api/settings). Aucune coordonnée n'est écrite dans le site : sans réponse
 * de l'API, les composants s'affichent sans elles (jamais avec des valeurs fausses).
 * Fonctions pures, testées à part.
 */
import { Lang } from '../../i18n/route-paths';
import { HotelSettings } from './hotel-settings.model';

/** Coordonnée affichée et son lien (`tel:`, `mailto:`, WhatsApp). */
export interface ContactLink {
  readonly display: string;
  readonly href: string;
}

export interface HotelInfo {
  readonly name: string;
  /** Adresse telle que saisie au back-office. */
  readonly address: string;
  /** Adresse en lignes : « 8, Avenue des Jambaars » puis « Plateau, Dakar ». */
  readonly addressLines: readonly string[];
  /** Parties de l'adresse : rue (« 8, Avenue des Jambaars »), quartier et ville s'ils y sont. */
  readonly street: string;
  readonly district: string | null;
  readonly city: string | null;
  readonly phone: ContactLink;
  /** null : pas de WhatsApp. */
  readonly whatsapp: ContactLink | null;
  readonly email: ContactLink;
  /** Heure d'arrivée, `HH:MM`. */
  readonly checkInTime: string;
  /** Heure de départ, `HH:MM`. */
  readonly checkOutTime: string;
}

/** Format d'une heure de l'API (00:00 à 23:59). */
const TIME = /^([01][0-9]|2[0-3]):([0-5][0-9])$/;

const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null;

/** Chiffres d'un numéro (« +221 30 123 45 67 » → « 221301234567 »), ou null s'il n'y en a pas. */
function digitsOf(phone: string): string | null {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 6 ? digits : null;
}

/** Lien d'appel : `tel:+221301234567` (le « + » gardé s'il est saisi). */
export function phoneLink(phone: string): ContactLink | null {
  const digits = digitsOf(phone);
  if (!digits) {
    return null;
  }
  const international = phone.trim().startsWith('+') || phone.trim().startsWith('00');
  const number = phone.trim().startsWith('00') ? digits.slice(2) : digits;
  return { display: phone.trim(), href: `tel:${international ? '+' : ''}${number}` };
}

/** Lien WhatsApp : `https://wa.me/221701234568` (numéro international, sans « + » ni espaces). */
export function whatsappLink(phone: string): ContactLink | null {
  const digits = digitsOf(phone);
  if (!digits) {
    return null;
  }
  const number = phone.trim().startsWith('00') ? digits.slice(2) : digits;
  return { display: phone.trim(), href: `https://wa.me/${number}` };
}

export function emailLink(email: string): ContactLink | null {
  const value = email.trim();
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value)
    ? { display: value, href: `mailto:${value}` }
    : null;
}

/**
 * Parties de l'adresse saisie : « 8, Avenue des Jambaars, Plateau, Dakar » → rue « 8, Avenue des
 * Jambaars », quartier « Plateau », ville « Dakar ». Deux parties : rue et ville ; une : la rue.
 */
export function addressParts(address: string): {
  street: string;
  district: string | null;
  city: string | null;
} {
  const parts = address
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length >= 3) {
    return { street: parts.slice(0, -2).join(', '), district: parts.at(-2)!, city: parts.at(-1)! };
  }
  return { street: parts[0] ?? '', district: null, city: parts[1] ?? null };
}

/**
 * Adresse en deux lignes, comme le template : quartier et ville passent à la ligne.
 * « 8, Avenue des Jambaars, Plateau, Dakar » → « 8, Avenue des Jambaars » / « Plateau, Dakar » ;
 * moins de trois parties : une seule ligne.
 */
export function addressLines(address: string): string[] {
  const { street, district, city } = addressParts(address);
  return district ? [street, `${district}, ${city}`] : [[street, city].filter(Boolean).join(', ')];
}

/**
 * Coordonnées affichables, ou null si la réponse n'est pas exploitable (champ obligatoire absent ou
 * mal formé) : mieux vaut aucune coordonnée qu'une coordonnée fausse.
 */
export function toHotelInfo(settings: Partial<HotelSettings> | null | undefined): HotelInfo | null {
  if (!settings || typeof settings !== 'object') {
    return null;
  }
  const name = text(settings.name);
  const address = text(settings.address);
  const phone = text(settings.phone);
  const email = text(settings.email);
  const whatsapp = text(settings.whatsapp);
  const checkIn = text(settings.checkInTime);
  const checkOut = text(settings.checkOutTime);
  const phoneValue = phone ? phoneLink(phone) : null;
  const emailValue = email ? emailLink(email) : null;
  if (
    !name ||
    !address ||
    !phoneValue ||
    !emailValue ||
    !checkIn ||
    !checkOut ||
    !TIME.test(checkIn) ||
    !TIME.test(checkOut)
  ) {
    return null;
  }
  return {
    name,
    address,
    addressLines: addressLines(address),
    ...addressParts(address),
    phone: phoneValue,
    whatsapp: whatsapp ? whatsappLink(whatsapp) : null,
    email: emailValue,
    checkInTime: checkIn,
    checkOutTime: checkOut,
  };
}

/**
 * Heure lisible, aux deux formes du template :
 * - `short` (Contact, FAQ) : « 15 h », « 15 h 30 » (espaces insécables) ; « 3 pm », « 3:30 pm » ;
 * - `full` (conditions générales) : « 15h00 », « 15h30 » ; « 3:00 pm », « 3:30 pm ».
 * Midi : « 12 pm » ; minuit : « 12 am ».
 */
export function hourText(time: string, lang: Lang, style: 'short' | 'full' = 'short'): string {
  const match = TIME.exec(time);
  if (!match) {
    return time;
  }
  const hours = Number(match[1]);
  const minutes = match[2];
  if (lang === 'fr') {
    if (style === 'full') {
      return `${hours}h${minutes}`;
    }
    return minutes === '00' ? `${hours}\u00a0h` : `${hours}\u00a0h\u00a0${minutes}`;
  }
  const suffix = hours < 12 ? 'am' : 'pm';
  const twelve = hours % 12 === 0 ? 12 : hours % 12;
  return minutes === '00' && style === 'short'
    ? `${twelve}\u00a0${suffix}`
    : `${twelve}:${minutes}\u00a0${suffix}`;
}
