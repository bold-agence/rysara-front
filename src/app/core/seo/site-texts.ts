/** Textes de référencement partagés (balises de la page et données structurées). */

/** Nom du site (og:site_name, données structurées). */
export const siteName = (): string => $localize`:@@seo.siteName:Rysara Hôtel`;

/** Titre et description de l'accueil, repris du template. */
export const homeTitle = (): string =>
  $localize`:@@home.pageTitle:Rysara Hôtel · 4 étoiles à Dakar`;
export const homeDescription = (): string =>
  $localize`:@@home.metaDescription:Hôtel 4 étoiles au cœur du Plateau, à Dakar : chambres, studios, restaurant, bar et salles de séminaire.`;
