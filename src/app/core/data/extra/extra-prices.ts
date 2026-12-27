/**
 * Montants cités par les textes du site : page Contact (bandeau « Accès » et FAQ : navette et
 * chauffeur) et conditions générales (navette, chauffeur, lit supplémentaire). Ils viennent tous de l'API (GET /api/extras) : aucun montant n'est écrit dans le
 * site. Un service absent, sur demande, sans prix ou facturé autrement que prévu donne `null` : la
 * phrase s'affiche alors sans montant, avec un renvoi vers le contact.
 */
import { BillingMode, Extra } from './extra.model';

/** Montants en FCFA, ou null quand l'API ne les donne pas. */
export interface ExtraPrices {
  /** Navette depuis l'aéroport AIBD, le trajet. */
  readonly transfer: number | null;
  /** Voiture avec chauffeur dans Dakar, la journée. */
  readonly driver: number | null;
  /** Lit supplémentaire, la nuit. */
  readonly extraBed: number | null;
}

export const NO_PRICES: ExtraPrices = { transfer: null, driver: null, extraBed: null };

/** Codes des services (ceux du site, gardés par l'API). */
export const TRANSFER_CODE = 'trf-in';
export const DRIVER_CODE = 'chauffeur';
export const EXTRA_BED_CODE = 'lit-sup';

/** Montant d'un service, s'il existe, a un prix et la facturation qu'annonce le texte. */
function priceOf(extras: readonly Extra[], code: string, billing: BillingMode): number | null {
  const extra = extras.find((item) => item.code === code);
  if (!extra || extra.onRequest || extra.billing !== billing) {
    return null;
  }
  return typeof extra.price === 'number' && extra.price > 0 ? extra.price : null;
}

/** Montants de la page ; `null` (API indisponible) donne la page sans montant. */
export function extraPrices(extras: readonly Extra[] | null): ExtraPrices {
  if (!extras) {
    return NO_PRICES;
  }
  return {
    transfer: priceOf(extras, TRANSFER_CODE, 'FLAT'),
    driver: priceOf(extras, DRIVER_CODE, 'PER_DAY'),
    extraBed: priceOf(extras, EXTRA_BED_CODE, 'PER_NIGHT'),
  };
}
