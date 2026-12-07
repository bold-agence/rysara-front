/** Icône d'équipement (GET /api/icons) : `svg` est un dessin à lire en formes sûres, jamais en HTML. */
export interface Icon {
  readonly code: string;
  readonly label: string;
  readonly svg: string;
}
