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
 * Adresses locales des deux sources pendant les tests : le template (e2e/support/static-server.mjs)
 * et la construction SSR du site, lancés par playwright.config.ts.
 */
export const BASE_URLS: Record<Source, string> = {
  template: 'http://localhost:5500',
  site: 'http://localhost:4000',
};

/**
 * API locale lue par le site pendant les captures (et par les tests pour aligner les photos du
 * template sur celles de l'API) : API_URL du .env du site, ou du terminal (qui l'emporte). Aucune
 * valeur par défaut. Elle doit accepter l'origine du site des captures : SITE_URL=http://localhost:4000
 * côté API.
 */
export const API_URL = requiredApiUrl();

function requiredApiUrl(): string {
  const value = process.env['API_URL']?.trim();
  if (!value) {
    throw new Error(
      'API_URL is required for the Playwright tests (local API with the seed data): ' +
        'set it in .env or in the shell.',
    );
  }
  return value;
}
