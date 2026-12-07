import { LocalizedText } from '../localized-text.model';

/** Facturation d'un service : forfait, par nuit ou par jour. */
export type BillingMode = 'FLAT' | 'PER_NIGHT' | 'PER_DAY';

/** Service de l'hôtel en ligne (transfert, voiture…), GET /api/extras. */
export interface Extra {
  readonly code: string;
  readonly name: LocalizedText;
  readonly description: LocalizedText;
  /** Prix en FCFA ; null pour un service sur demande. */
  readonly price: number | null;
  readonly billing: BillingMode;
  readonly onRequest: boolean;
}
