/** Clés de sessionStorage, identiques au template (une visite déjà commencée garde son comportement). */
export const STORAGE_KEYS = {
  /** Présent après la première page de la session : l'écran de chargement est alors plus court. */
  visited: 'rysara-vu',
} as const;
