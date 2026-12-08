/**
 * Origine écrite par le rendu Angular à la place de SITE_URL (adresses canoniques, hreflang, Open
 * Graph, données structurées). Les pages pré-rendues sont produites à la construction, quand SITE_URL
 * n'est pas encore connue : le serveur remplace ce marqueur par SITE_URL dans chaque page envoyée,
 * pré-rendue ou rendue à la demande. Le domaine `.invalid` est réservé : il ne peut viser aucun site.
 */
export const SITE_URL_PLACEHOLDER = 'https://site-url.rysara.invalid';

/** Remplace le marqueur par l'adresse publique du site dans une page HTML. */
export function injectSiteUrl(html: string, siteUrl: string): string {
  return html.replaceAll(SITE_URL_PLACEHOLDER, siteUrl);
}
