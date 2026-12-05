import { InjectionToken } from '@angular/core';
import { Lang } from './route-paths';

/**
 * Langue de l'application construite. Chaque langue est une construction séparée : ce texte est remplacé
 * à la construction par sa traduction (« en » dans messages.en.json), il ne coûte rien à l'exécution.
 */
export const BUILD_LANG: Lang = $localize`:@@common.langCode:fr` === 'en' ? 'en' : 'fr';

/** Langue courante, injectable (les tests unitaires la remplacent pour vérifier l'anglais). */
export const CURRENT_LANG = new InjectionToken<Lang>('CURRENT_LANG', {
  providedIn: 'root',
  factory: () => BUILD_LANG,
});
