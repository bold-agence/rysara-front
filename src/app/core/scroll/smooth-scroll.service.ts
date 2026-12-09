import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import type Lenis from 'lenis';
import { MotionPreferencesService } from '../platform/motion-preferences.service';

/** Hauteur de la sous-navigation collante, ajoutée au décalage d'une ancre (valeur du template). */
const SUBNAV_HEIGHT = 54;

/**
 * Défilement doux Lenis (réglages du template : 1,25 s, molette lissée).
 * - Démarré seulement dans le navigateur, et jamais si le visiteur demande moins d'animations.
 * - En pause pendant le chargement, le menu et le panneau : le menu, le panneau et l'agrandissement
 *   des photos défilent normalement (option `prevent`).
 * - Sans Lenis, toutes les méthodes se replient sur le défilement natif.
 */
@Injectable({ providedIn: 'root' })
export class SmoothScrollService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly motion = inject(MotionPreferencesService);

  private lenis: Lenis | null = null;
  /** État voulu avant que Lenis soit chargé (import à la demande). */
  private running = false;
  private readonly scrollListeners = new Set<() => void>();

  /** Charge et démarre Lenis, en pause. À appeler une fois, dans le navigateur. */
  async init(): Promise<void> {
    if (!this.isBrowser || this.motion.reducedMotion || this.lenis) {
      return;
    }
    const { default: LenisClass } = await import('lenis');
    const lenis = new LenisClass({
      duration: 1.25,
      smoothWheel: true,
      prevent: (node: HTMLElement) =>
        node.id === 'menu' || node.id === 'book' || node.classList?.contains('lb'),
    });
    lenis.on('scroll', () => this.scrollListeners.forEach((listener) => listener()));
    const raf = (time: number) => {
      lenis.raf(time);
      requestAnimationFrame(raf);
    };
    requestAnimationFrame(raf);
    this.lenis = lenis;
    if (this.running) {
      lenis.start();
    } else {
      lenis.stop();
    }
  }

  start(): void {
    this.running = true;
    this.lenis?.start();
  }

  stop(): void {
    this.running = false;
    this.lenis?.stop();
  }

  /** Appelé à chaque image de défilement de Lenis (en plus de l'événement `scroll` du navigateur). */
  onLenisScroll(listener: () => void): () => void {
    this.scrollListeners.add(listener);
    return () => this.scrollListeners.delete(listener);
  }

  /** Retour immédiat en haut de la page (changement de page, fin du chargement). */
  jumpToTop(): void {
    if (!this.isBrowser) {
      return;
    }
    this.lenis?.scrollTo(0, { immediate: true, force: true });
    window.scrollTo(0, 0);
  }

  /** Remonte doucement en haut de la page (bouton « remonter »). */
  scrollToTop(): void {
    if (!this.isBrowser) {
      return;
    }
    if (this.lenis) {
      this.lenis.scrollTo(0, { duration: 1.6 });
    } else {
      window.scrollTo({ top: 0, behavior: this.motion.reducedMotion ? 'auto' : 'smooth' });
    }
  }

  /** Défile doucement jusqu'à une position (page Réservation : liste, calendrier, étape). */
  scrollToY(top: number, duration = 1): void {
    if (!this.isBrowser) {
      return;
    }
    const y = Math.max(0, top);
    if (this.lenis) {
      this.lenis.scrollTo(y, { duration });
    } else {
      window.scrollTo({ top: y, behavior: this.motion.reducedMotion ? 'auto' : 'smooth' });
    }
  }

  /** Hauteur de l'en-tête fixe (à laisser libre au-dessus de ce qu'on amène à l'écran). */
  headerHeight(): number {
    return this.isBrowser ? (document.getElementById('header')?.offsetHeight ?? 0) : 0;
  }

  /**
   * Défile jusqu'à une ancre (`top` ou l'identifiant d'une section), en laissant la place de l'en-tête
   * et de la sous-navigation. `instant` : saut immédiat (arrivée sur une page avec une ancre).
   * Renvoie `false` si l'ancre n'existe pas dans la page.
   */
  scrollToAnchor(id: string, instant = false): boolean {
    if (!this.isBrowser) {
      return false;
    }
    const element = id === 'top' ? null : document.getElementById(id);
    if (id !== 'top' && !element) {
      return false;
    }
    const header = document.getElementById('header');
    const subnav = document.querySelector<HTMLElement>('.subnav');
    if (instant) {
      const top = element
        ? Math.max(
            0,
            element.getBoundingClientRect().top +
              window.scrollY -
              (header?.offsetHeight ?? 0) -
              (subnav ? SUBNAV_HEIGHT : 0),
          )
        : 0;
      window.scrollTo(0, top);
      this.lenis?.scrollTo(top, { immediate: true, force: true });
      return true;
    }
    const offset = -((header?.offsetHeight ?? 0) + (subnav?.offsetHeight ?? 0));
    if (this.lenis) {
      this.lenis.scrollTo(element ?? 0, { offset: element ? offset : 0, duration: 1.6 });
    } else if (element) {
      element.scrollIntoView({ behavior: this.motion.reducedMotion ? 'auto' : 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: this.motion.reducedMotion ? 'auto' : 'smooth' });
    }
    return true;
  }
}
