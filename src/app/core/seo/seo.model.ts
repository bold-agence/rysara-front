import { HotelInfo } from '../data/settings/hotel-info';
import { Lang, RouteKey, RouteParams } from '../i18n/route-paths';

/** Ce qu'il faut pour construire les données structurées d'une page (adresses absolues). */
export interface JsonLdContext {
  readonly siteUrl: string;
  readonly lang: Lang;
  /** Coordonnées et horaires de l'API ; null si elle n'a pas répondu (données sans eux). */
  readonly hotel: HotelInfo | null;
}

/** Objet schema.org (JSON-LD). */
export type JsonLd = Readonly<Record<string, unknown>>;

/** Balises de référencement d'une page. */
export interface PageSeo {
  readonly title: string;
  readonly description: string;
  /**
   * Page de la table des chemins : adresse canonique et liens vers l'autre langue (hreflang).
   * `null` pour une page d'erreur (404, 503) : ni canonique ni hreflang.
   */
  readonly page: { readonly key: RouteKey; readonly params?: RouteParams } | null;
  /** Page à ne pas indexer (pages légales, erreurs). */
  readonly noindex?: boolean;
  /** Image de partage (Open Graph), chemin `/assets/…` ; par défaut la façade de l'hôtel. */
  readonly image?: string;
  /** Texte alternatif de l'image de partage (og:image:alt). */
  readonly imageAlt?: string;
  /** Données structurées de la page (Hotel, BreadcrumbList…). */
  readonly jsonLd?: (context: JsonLdContext) => readonly JsonLd[];
}

/** Partie déclarée dans les `data.seo` d'une route : le titre vient de `title`, la page de `routeKey`. */
export type RouteSeo = Omit<PageSeo, 'title' | 'page'>;
