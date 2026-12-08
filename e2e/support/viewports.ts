/** Les trois tailles d'écran des captures : téléphone, tablette, ordinateur. */
export const VIEWPORTS = {
  mobile: { width: 375, height: 812 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1440, height: 900 },
} as const;

export type ViewportName = keyof typeof VIEWPORTS;

/** Les deux sources comparées : le template de référence et le site Angular. */
export type Source = 'template' | 'site';

/**
 * API locale lue par le site pendant les captures (et par les tests pour aligner les photos du
 * template sur celles de l'API). Elle doit accepter l'origine du site des captures :
 * SITE_URL=http://localhost:4000 côté API.
 */
export const API_URL = process.env['API_URL'] ?? 'http://localhost:3000/api';
