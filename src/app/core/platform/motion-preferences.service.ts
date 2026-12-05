import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

/**
 * Préférences de l'appareil, lues une fois dans le navigateur (comme le template).
 * Côté serveur, toutes valent `false` : aucun effet n'est démarré pendant le rendu serveur.
 */
@Injectable({ providedIn: 'root' })
export class MotionPreferencesService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  /** Le visiteur demande moins d'animations : pas de Lenis, de rideau, de curseur ni d'attente. */
  readonly reducedMotion = this.matches('(prefers-reduced-motion: reduce)');

  /** Souris précise avec survol : le curseur personnalisé peut être affiché. */
  readonly finePointer = this.matches('(hover: hover) and (pointer: fine)');

  /** Pas de survol (téléphone, tablette). */
  readonly noHover = !this.matches('(hover: hover)');

  private matches(query: string): boolean {
    return this.isBrowser && typeof matchMedia === 'function' && matchMedia(query).matches;
  }
}
