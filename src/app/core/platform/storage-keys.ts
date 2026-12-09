/** Clés de sessionStorage, identiques au template (une visite déjà commencée garde son comportement). */
export const STORAGE_KEYS = {
  /** Présent après la première page de la session : l'écran de chargement est alors plus court. */
  visited: 'rysara-vu',
  /** Réservation en cours (séjour, services, tri, étape atteinte), vidée après l'envoi. */
  booking: 'rysara-resa',
} as const;
