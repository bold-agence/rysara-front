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
    this.jumpTo(0);
  }

  /** Saut immédiat à une position, Lenis compris. */
  jumpTo(top: number): void {
    if (!this.isBrowser) {
      return;
    }
    this.lenis?.scrollTo(top, { immediate: true, force: true });
    window.scrollTo(0, top);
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
   * Position de défilement d'une ancre (`top` ou l'identifiant d'une section), comme le template : le
   * haut de la section arrive sous l'en-tête fixe et, s'il y en a une, sous la sous-navigation.
   * Une seule mesure pour la glissade, le saut immédiat et les mouvements réduits : la règle CSS
   * `scroll-margin-top` (que Lenis et `scrollIntoView` appliqueraient en plus) n'est pas utilisée.
   * `null` si l'ancre n'existe pas dans la page.
   */
  anchorTop(id: string): number | null {
    if (!this.isBrowser) {
      return null;
    }
    if (id === 'top') {
      return 0;
    }
    const element = document.getElementById(id);
    if (!element) {
      return null;
    }
    const subnav = document.querySelector('.subnav') ? SUBNAV_HEIGHT : 0;
    const top = element.getBoundingClientRect().top + window.scrollY - this.headerHeight() - subnav;
    return Math.max(0, Math.round(top));
  }

  /**
   * Va à une ancre : glissade douce (Lenis, 1,6 s), ou saut immédiat si `instant` (arrivée sur une page,
   * sous le rideau) ou si le visiteur demande moins d'animations. Renvoie `false` si l'ancre n'existe
   * pas dans la page.
   */
  scrollToAnchor(id: string, instant = false): boolean {
    const top = this.anchorTop(id);
    if (top === null) {
      return false;
    }
    if (instant || this.motion.reducedMotion) {
      this.jumpTo(top);
    } else if (this.lenis) {
      this.lenis.scrollTo(top, { duration: 1.6 });
    } else {
      window.scrollTo({ top, behavior: 'smooth' });
    }
    return true;
  }
}
