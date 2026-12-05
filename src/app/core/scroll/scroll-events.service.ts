import { DestroyRef, Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { SmoothScrollService } from './smooth-scroll.service';

/**
 * Un seul point d'écoute du défilement pour toute la mise en page (en-tête, bouton remonter, curseur…).
 * Comme le template, les calculs sont faits dans la même image que le défilement doux (Lenis) et,
 * sans Lenis, une fois par image au plus pendant le défilement natif.
 * Rien n'est écouté côté serveur.
 */
@Injectable({ providedIn: 'root' })
export class ScrollEventsService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly smoothScroll = inject(SmoothScrollService);
  private readonly listeners = new Set<() => void>();
  private started = false;

  /**
   * Inscrit une fonction appelée à chaque défilement (et tout de suite une première fois).
   * Elle est retirée à la destruction du composant qui l'a inscrite.
   */
  listen(listener: () => void, destroyRef: DestroyRef): void {
    if (!this.isBrowser) {
      return;
    }
    this.start();
    this.listeners.add(listener);
    destroyRef.onDestroy(() => this.listeners.delete(listener));
    listener();
  }

  /** Recalcule tout (après un changement de page ou de taille d'écran). */
  refresh(): void {
    this.listeners.forEach((listener) => listener());
  }

  private start(): void {
    if (this.started) {
      return;
    }
    this.started = true;
    this.smoothScroll.onLenisScroll(() => this.refresh());
    let ticking = false;
    const onFrame = () => {
      ticking = false;
      this.refresh();
    };
    const schedule = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(onFrame);
      }
    };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
  }
}
