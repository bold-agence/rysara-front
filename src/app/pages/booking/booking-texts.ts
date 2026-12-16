import {
  NARROW_SPACE,
  adults,
  children,
  formatAmount,
  guestsText,
  surfaceText,
} from '../../core/data/accommodation/accommodation-display';
import {
  Accommodation,
  AccommodationCategory,
} from '../../core/data/accommodation/accommodation.model';
import { StayAvailability, StayPackage } from '../../core/data/availability/availability.model';
import { Extra } from '../../core/data/extra/extra.model';
import { StayExtraLine } from '../../core/data/reservation/reservation.model';
import { Lang } from '../../core/i18n/route-paths';

/**
 * Textes de la page Réservation (rysara.js : dictionnaires `T` et `R`). Les montants viennent tous de
 * l'API : ces fonctions ne font que les mettre en forme (groupes de milliers, « FCFA », unités).
 * Fonctions pures, testées à part.
 */

/** « 132 500 FCFA » (espaces fines, comme rysara.js), « 132,500 FCFA » en anglais. */
export function money(value: number, lang: Lang): string {
  return `${number(value, lang)}${NARROW_SPACE}FCFA`;
}

/** « 132 500 », sans unité (détail d'un prix : « 3 nuits × 132 500 FCFA »). */
export function number(value: number, lang: Lang): string {
  return formatAmount(value, lang, NARROW_SPACE);
}

export function nightsLabel(count: number): string {
  return count === 1
    ? $localize`:@@booking.nights.one:${count}:count: nuit`
    : $localize`:@@booking.nights.other:${count}:count: nuits`;
}

export function daysLabel(count: number): string {
  return count === 1
    ? $localize`:@@booking.days.one:${count}:count: jour`
    : $localize`:@@booking.days.other:${count}:count: jours`;
}

/**
 * Nom d'un service, avec ses jours pour un service facturé par jour (`days` null sinon) :
 * « Voiture avec chauffeur · 2 jours ».
 */
export function extraName(name: string, days: number | null): string {
  return days === null ? name : `${name} · ${daysLabel(days)}`;
}

/** Jours d'une ligne du devis ou de la demande : sa quantité, pour un service par jour seulement. */
export function lineDays(line: Pick<StayExtraLine, 'billing' | 'quantity'>): number | null {
  return line.billing === 'PER_DAY' ? line.quantity : null;
}

export function roomsLabel(count: number): string {
  return count === 1
    ? $localize`:@@booking.rooms.one:${count}:count: chambre`
    : $localize`:@@booking.rooms.other:${count}:count: chambres`;
}

/** Invités demandés : « 2 adultes », « 2 adultes, 1 enfant » (template : guestsTxt). */
export function guestsLabel(adultCount: number, childCount: number): string {
  return childCount ? `${adults(adultCount)}, ${children(childCount)}` : adults(adultCount);
}

/** Invités du récapitulatif : « 2 adultes, 1 enfant · 2 chambres » (chambres au-delà d'une). */
export function partyLabel(adultCount: number, childCount: number, rooms: number): string {
  const guests = guestsLabel(adultCount, childCount);
  return rooms > 1 ? `${guests} · ${roomsLabel(rooms)}` : guests;
}

/** Formats de date du template (fmtF, fmtD, fmtS). */
export type DateStyle = 'field' | 'fieldShort' | 'long' | 'short';

const DATE_OPTIONS: Record<DateStyle, Intl.DateTimeFormatOptions> = {
  field: { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' },
  fieldShort: { weekday: 'short', day: 'numeric', month: 'short' },
  long: { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' },
  short: { day: 'numeric', month: 'short' },
};

/** Date `AAAA-MM-JJ` en toutes lettres (« mer. 12 mars 2030 »), « – » sans date. */
export function formatDate(iso: string, lang: Lang, style: DateStyle): string {
  if (!iso) {
    return '–';
  }
  return new Date(`${iso}T12:00:00`).toLocaleDateString(
    lang === 'en' ? 'en-GB' : 'fr-FR',
    DATE_OPTIONS[style],
  );
}

/** Nom d'une catégorie au singulier, sur une carte de la liste (« Chambre & Suite »). */
export function categoryName(category: AccommodationCategory): string {
  return category === 'ROOM'
    ? $localize`:@@booking.card.room:Chambre & Suite`
    : $localize`:@@booking.card.apartment:Appartement`;
}

/** Lignes d'information d'une carte : « 20 m² · 1 lit King size · Vue sur le jardin », capacité. */
export function cardInfo(accommodation: Accommodation, lang: Lang): [string, string] {
  const guests = guestsText(accommodation, 'comma');
  return [
    `${surfaceText(accommodation)} · ${accommodation.bed[lang]} · ${accommodation.view[lang]}`,
    $localize`:@@booking.card.upTo:Jusqu'à ${guests}:guests:`,
  ];
}

/** Prix « dès … » d'un hébergement sans dates : prix d'une nuit, ou forfait d'une semaine. */
export function startingPriceText(accommodation: Accommodation, lang: Lang): string {
  const amount = accommodation.nightlyRate ?? accommodation.packages?.oneWeek ?? null;
  if (amount === null) {
    return '–';
  }
  const price = money(amount, lang);
  return $localize`:@@booking.price.from:dès ${price}:price:`;
}

export function packageName(stayPackage: StayPackage): string {
  switch (stayPackage) {
    case 'ONE_WEEK':
      return $localize`:@@booking.package.oneWeek:Forfait 1 semaine`;
    case 'TWO_WEEKS':
      return $localize`:@@booking.package.twoWeeks:Forfait 2 semaines`;
    case 'THREE_WEEKS':
      return $localize`:@@booking.package.threeWeeks:Forfait 3 semaines`;
    case 'ONE_MONTH':
      return $localize`:@@booking.package.oneMonth:Forfait 1 mois`;
  }
}

/** Prix d'une carte (rysara.js : estimate) : montant en grand, détail, étiquette « 7 nuits minimum ». */
export interface CardPrice {
  readonly amount: string;
  readonly detail: string;
  readonly minimumNights: boolean;
}

/**
 * Prix d'une carte : sans dates (ou en attendant les disponibilités), le prix « dès » du catalogue ;
 * avec dates, le montant de l'API pour le nombre de chambres demandé.
 */
export function cardPrice(
  accommodation: Accommodation,
  entry: StayAvailability | undefined,
  nights: number,
  rooms: number,
  lang: Lang,
): CardPrice {
  if (!nights || !entry) {
    return {
      amount: startingPriceText(accommodation, lang),
      detail:
        accommodation.category === 'ROOM'
          ? $localize`:@@booking.price.perNight:par nuit`
          : $localize`:@@booking.price.perWeek:par semaine`,
      minimumNights: false,
    };
  }
  if (entry.onQuote || entry.accommodationAmount === null) {
    return {
      amount: onQuoteText(),
      detail: $localize`:@@booking.price.overMonth:Séjour de plus d'un mois`,
      minimumNights: false,
    };
  }
  let detail: string;
  if (entry.package) {
    detail = packageName(entry.package);
  } else {
    const rate =
      accommodation.nightlyRate === null ? '' : ` × ${money(accommodation.nightlyRate, lang)}`;
    detail = `${nightsLabel(nights)}${rate}`;
  }
  return {
    amount: money(entry.accommodationAmount, lang),
    detail: rooms > 1 ? `${rooms} × ${detail}` : detail,
    minimumNights: entry.belowMinimumNights,
  };
}

/** « 7 nuits minimum » (durée minimale de l'hébergement, donnée par l'API). */
export function minimumNightsText(count: number): string {
  return $localize`:@@booking.card.minimum:${count}:count: nuits minimum`;
}

/** Estimation sans dates avec des services chiffrés cochés : « À partir de … + services ». */
export function withServicesText(amount: string): string {
  return $localize`:@@booking.estimate.withServices:${amount}:amount: + services`;
}

/**
 * Détail d'une estimation, sous le total : « Hébergement 530 000 · Services 25 000 ». Les deux
 * montants viennent tels quels de l'API (accommodationAmount, extrasAmount).
 */
export function amountsBreakdown(accommodation: number, extras: number, lang: Lang): string {
  const lodging = number(accommodation, lang);
  const services = number(extras, lang);
  return $localize`:@@booking.estimate.breakdown:Hébergement ${lodging}:accommodation: · Services ${services}:extras:`;
}

export function onQuoteText(): string {
  return $localize`:@@booking.price.onQuote:Sur devis`;
}

/** Prix d'un service dans la liste des services (catalogue) : « 25 000 FCFA / nuit ». */
export function extraPrice(extra: Extra, lang: Lang): string {
  if (extra.onRequest || extra.price === null) {
    return onRequestText();
  }
  return `${money(extra.price, lang)}${unitSuffix(extra.billing)}`;
}

export function onRequestText(): string {
  return $localize`:@@booking.extra.onRequest:Sur demande`;
}

function unitSuffix(billing: Extra['billing']): string {
  switch (billing) {
    case 'PER_NIGHT':
      return $localize`:@@booking.extra.perNight: / nuit`;
    case 'PER_DAY':
      return $localize`:@@booking.extra.perDay: / jour`;
    case 'FLAT':
      return '';
  }
}

/**
 * Montant d'un service dans le récapitulatif (rysara.js : svcLine) : la ligne du devis si elle est
 * là (« + 75 000 FCFA (3 × 25 000) »), sinon le prix du catalogue.
 */
export function extraLineText(extra: Extra, line: StayExtraLine | undefined, lang: Lang): string {
  if (extra.onRequest || extra.price === null || (line && line.unitPrice === null)) {
    return onRequestText();
  }
  if (!line || line.amount === null) {
    // Sans devis (pas de dates), ou service à la journée : le prix unitaire et son unité.
    return extra.billing === 'FLAT' ? `+ ${money(extra.price, lang)}` : extraPrice(extra, lang);
  }
  const quantity = line.quantity ?? 1;
  const detail =
    quantity > 1 && line.unitPrice !== null
      ? ` (${quantity} × ${number(line.unitPrice, lang)})`
      : '';
  return `+ ${money(line.amount, lang)}${detail}`;
}

/** Compte de la liste (rysara.js : #rsCount) : « 4 hébergements disponibles », « Aucun résultat ». */
export function countText(count: number, category: AccommodationCategory | null): string {
  if (!count) {
    return $localize`:@@booking.count.none:Aucun résultat`;
  }
  if (category === 'ROOM') {
    return count === 1
      ? $localize`:@@booking.count.room.one:${count}:count: chambre disponible`
      : $localize`:@@booking.count.room.other:${count}:count: chambres disponibles`;
  }
  if (category === 'STUDIO') {
    return count === 1
      ? $localize`:@@booking.count.apartment.one:${count}:count: appartement disponible`
      : $localize`:@@booking.count.apartment.other:${count}:count: appartements disponibles`;
  }
  return count === 1
    ? $localize`:@@booking.count.all.one:${count}:count: hébergement disponible`
    : $localize`:@@booking.count.all.other:${count}:count: hébergements disponibles`;
}

/** Ce que décrit la ligne sous le compte (rysara.js : #rsCountSub). */
export interface CountDetails {
  readonly checkIn: string;
  readonly checkOut: string;
  readonly nights: number;
  readonly adults: number;
  readonly children: number;
  readonly unavailable: number;
  readonly tooSmall: number;
  /** Disponibilités en cours de chargement. */
  readonly checking: boolean;
}

/**
 * « Du 12 mars au 15 mars · 3 nuits · 2 adultes — masqués : 1 indisponible à ces dates, 2 trop petits
 * pour 2 adultes, 1 enfant », ou « Ajoutez vos dates pour voir le prix du séjour · 2 adultes ».
 */
export function countDetails(details: CountDetails, lang: Lang): string {
  const guests = guestsLabel(details.adults, details.children);
  let stay: string;
  if (details.nights) {
    const from = formatDate(details.checkIn, lang, 'short');
    const to = formatDate(details.checkOut, lang, 'short');
    const nights = nightsLabel(details.nights);
    stay = $localize`:@@booking.count.stay:Du ${from}:from: au ${to}:to: · ${nights}:nights:`;
  } else {
    stay = $localize`:@@booking.count.addDates:Ajoutez vos dates pour voir le prix du séjour`;
  }
  const hidden: string[] = [];
  if (details.unavailable) {
    const count = details.unavailable;
    hidden.push(
      count === 1
        ? $localize`:@@booking.count.unavailable.one:${count}:count: indisponible à ces dates`
        : $localize`:@@booking.count.unavailable.other:${count}:count: indisponibles à ces dates`,
    );
  }
  if (details.tooSmall) {
    const count = details.tooSmall;
    hidden.push(
      count === 1
        ? $localize`:@@booking.count.tooSmall.one:${count}:count: trop petit pour ${guests}:guests:`
        : $localize`:@@booking.count.tooSmall.other:${count}:count: trop petits pour ${guests}:guests:`,
    );
  }
  let text = `${stay} · ${guests}`;
  if (details.checking) {
    text += ` · ${$localize`:@@booking.count.checking:Vérification des disponibilités…`}`;
  } else if (hidden.length) {
    const list = hidden.join(', ');
    text += $localize`:@@booking.count.hidden: — masqués : ${list}:list:`;
  }
  return text;
}

/** « 1–4 sur 8 » (rysara.js : #rsRange). */
export function rangeText(start: number, shown: number, total: number): string {
  if (!total) {
    return '';
  }
  const first = start + 1;
  const last = start + shown;
  return $localize`:@@booking.count.range:${first}:first:–${last}:last: sur ${total}:total:`;
}

/** Nom d'un hébergement de l'onglet, au singulier, pour « Aucun … pour cette recherche ». */
function tabNoun(category: AccommodationCategory | null): string {
  if (category === 'ROOM') {
    return $localize`:@@booking.empty.room:chambre`;
  }
  if (category === 'STUDIO') {
    return $localize`:@@booking.empty.apartment:appartement`;
  }
  return $localize`:@@booking.empty.accommodation:hébergement`;
}

/** Textes de l'état « aucun résultat » (rysara.js : #rsEmpty). */
export interface EmptyTexts {
  readonly title: string;
  readonly text: string;
}

export function emptyCategoryTexts(
  category: AccommodationCategory | null,
  others: number,
): EmptyTexts {
  const noun = tabNoun(category);
  return {
    title: $localize`:@@booking.empty.category.title:Aucun ${noun}:noun: pour cette recherche`,
    text:
      others === 1
        ? $localize`:@@booking.empty.category.one:${others}:count: autre hébergement correspond à vos dates et au nombre de personnes.`
        : $localize`:@@booking.empty.category.other:${others}:count: autres hébergements correspondent à vos dates et au nombre de personnes.`,
  };
}

export function emptyCapacityTexts(adultCount: number, childCount: number): EmptyTexts {
  const guests = guestsLabel(adultCount, childCount);
  return {
    title: $localize`:@@booking.empty.capacity.title:Aucun hébergement pour ${guests}:guests:`,
    text: $localize`:@@booking.empty.capacity.text:Nos chambres et appartements accueillent 2 adultes, et 1 enfant en Chambre Deluxe, en Suite Junior et dans les appartements. Pour un groupe, réservez plusieurs hébergements ou appelez l'hôtel : nous trouverons la meilleure solution.`,
  };
}

export function emptyFullTexts(): EmptyTexts {
  return {
    title: $localize`:@@booking.empty.full.title:Complet à ces dates`,
    text: $localize`:@@booking.empty.full.text:Essayez d'autres dates ou appelez l'hôtel.`,
  };
}

/** « Plus que 2 chambres à ces dates ». */
export function roomsLeftText(count: number): string {
  return count === 1
    ? $localize`:@@booking.card.left.one:Plus que ${count}:count: chambre à ces dates`
    : $localize`:@@booking.card.left.other:Plus que ${count}:count: chambres à ces dates`;
}
