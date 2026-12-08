import { RouteKey } from '../../core/i18n/route-paths';

/**
 * Lien affiché par un composant partagé, vers :
 * - une page du site (`route`, avec ancre et paramètres facultatifs) ;
 * - une ancre de la page affichée (`href: '#section'`) ;
 * - une autre adresse (`href` : tel:, mailto:, https:, fichier). `external` : nouvel onglet.
 */
export interface PageLink {
  readonly label: string;
  readonly route?: RouteKey;
  readonly fragment?: string;
  readonly queryParams?: Readonly<Record<string, string>>;
  readonly href?: string;
  readonly external?: boolean;
}
