/**
 * Pages du site, en français et en anglais, dans le même ordre : la page d'indice i en français a pour
 * équivalent la page d'indice i en anglais (bouton FR/EN).
 */
export const SLUGS = [
  'chambre-standard',
  'chambre-superieure',
  'chambre-deluxe',
  'suite-junior',
  'studio-ella',
  'studio-imran',
  'studio-sheeran',
  'studio-romy',
] as const;

export const FR_PAGES = [
  '/',
  '/notre-hotel/',
  '/nos-hebergements/',
  ...SLUGS.map((slug) => `/accommodation/${slug}/`),
  '/restaurant/',
  '/seminaires/',
  '/contact/',
  '/reservation/',
  '/mentions-legales/',
  '/conditions-generales/',
  '/politique-de-confidentialite/',
] as const;

export const EN_PAGES = [
  '/en/',
  '/en/our-hotel/',
  '/en/accommodation/',
  ...SLUGS.map((slug) => `/en/accommodation/${slug}/`),
  '/en/restaurant/',
  '/en/meetings-events/',
  '/en/contact/',
  '/en/booking/',
  '/en/legal-notice/',
  '/en/terms-and-conditions/',
  '/en/privacy-policy/',
] as const;

export type SiteLang = 'fr' | 'en';

export const langOf = (path: string): SiteLang =>
  path === '/en' || path.startsWith('/en/') ? 'en' : 'fr';

/** Page équivalente dans l'autre langue (`null` si la page n'est pas dans les listes). */
export function equivalentPage(path: string): string | null {
  const frIndex = (FR_PAGES as readonly string[]).indexOf(path);
  if (frIndex >= 0) {
    return EN_PAGES[frIndex];
  }
  const enIndex = (EN_PAGES as readonly string[]).indexOf(path);
  return enIndex >= 0 ? FR_PAGES[enIndex] : null;
}
