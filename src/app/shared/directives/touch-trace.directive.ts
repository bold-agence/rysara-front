import { DestroyRef, Directive, ElementRef, afterNextRender, inject } from '@angular/core';
import { MotionPreferencesService } from '../../core/platform/motion-preferences.service';

/**
 * Valeurs (`.value`) au doigt : le trait qui se dessine au survol sur ordinateur se dessine ici quand la
 * valeur arrive à l'écran (classe `in-view`, valeurs du template : 60 % visible, 10 % au-dessus du bas).
 * Rien sur un écran avec survol.
 */
@Directive({ selector: '[ryTouchTrace]' })
export class TouchTraceDirective {
  constructor() {
    const element: HTMLElement = inject(ElementRef).nativeElement;
    const motion = inject(MotionPreferencesService);
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      if (!motion.noHover || !('IntersectionObserver' in window)) {
        return;
      }
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            element.classList.add('in-view');
            observer.disconnect();
          }
        },
        { threshold: 0.6, rootMargin: '0px 0px -10% 0px' },
      );
      observer.observe(element);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }
}
