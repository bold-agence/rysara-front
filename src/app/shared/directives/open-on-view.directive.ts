import { DestroyRef, Directive, ElementRef, afterNextRender, inject, input } from '@angular/core';
import { MotionPreferencesService } from '../../core/platform/motion-preferences.service';

/** Part du cadre visible à l'écran pour que le logo s'ouvre (valeur du template). */
const VISIBLE_SHARE = 0.4;

/**
 * Logo (`.logo-open`) qui s'ouvre quand il arrive à l'écran (classe `is-open`), une seule fois :
 * logo de la présentation de l'accueil. `observe` : cadre observé, s'il diffère du logo.
 * Ouvert tout de suite si le visiteur demande moins d'animations.
 */
@Directive({ selector: '[ryOpenOnView]' })
export class OpenOnViewDirective {
  readonly observe = input<HTMLElement | null>(null);

  constructor() {
    const element: HTMLElement = inject(ElementRef).nativeElement;
    const motion = inject(MotionPreferencesService);
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      if (motion.reducedMotion || !('IntersectionObserver' in window)) {
        element.classList.add('is-open');
        return;
      }
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            element.classList.add('is-open');
            observer.disconnect();
          }
        },
        { threshold: VISIBLE_SHARE },
      );
      observer.observe(this.observe() ?? element);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }
}
