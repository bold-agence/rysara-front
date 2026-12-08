import { Component, DestroyRef, PLATFORM_ID, inject, input, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { MotionPreferencesService } from '../../../core/platform/motion-preferences.service';

/** Un témoignage : citation (guillemets compris) et signature. */
export interface Review {
  readonly quote: string;
  readonly author: string;
}

/** Une note sur un site d'avis (« 4,5/5 », « Booking »). */
export interface ReviewScore {
  readonly value: string;
  readonly source: string;
}

/** Durée d'affichage d'un témoignage (valeur du template). */
const ROTATION_MS = 6500;

/**
 * Témoignages (`.reviews`) : un à la fois, points pour choisir, notes facultatives.
 * - Rotation toutes les 6,5 s, sauf si le visiteur demande moins d'animations ; elle s'arrête tant que
 *   la souris ou le focus est sur les témoignages (critère WCAG 2.2.2).
 * - Les changements ne sont annoncés aux lecteurs d'écran (`aria-live`) qu'après un choix du visiteur.
 */
@Component({
  selector: 'section[ry-reviews]',
  templateUrl: './reviews.component.html',
  styleUrl: './reviews.component.css',
  host: {
    class: 'section reviews',
    '[class.reviews--scores]': 'scores().length > 0',
    '(mouseenter)': 'pause(true)',
    '(mouseleave)': 'pause(false)',
    '(focusin)': 'pause(true)',
    '(focusout)': 'pause(false)',
  },
})
export class ReviewsComponent {
  readonly label = input.required<string>();
  readonly reviews = input.required<readonly Review[]>();
  readonly scores = input<readonly ReviewScore[]>([]);

  protected readonly dotLabel = $localize`:@@shared.reviews.dot:Témoignage`;
  protected readonly current = signal(0);
  /** Vrai après un choix du visiteur : les changements sont alors annoncés. */
  protected readonly manual = signal(false);

  private readonly rotate: boolean;
  private paused = false;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor() {
    const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
    this.rotate = isBrowser && !inject(MotionPreferencesService).reducedMotion;
    this.restart();
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer));
  }

  protected choose(index: number): void {
    this.manual.set(true);
    this.current.set(index);
    this.restart();
  }

  protected pause(paused: boolean): void {
    this.paused = paused;
  }

  private restart(): void {
    clearInterval(this.timer);
    if (!this.rotate) {
      return;
    }
    this.timer = setInterval(() => {
      if (!this.paused) {
        this.current.set((this.current() + 1) % this.reviews().length);
      }
    }, ROTATION_MS);
  }
}
