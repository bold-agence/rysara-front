import { DestroyRef, Directive, ElementRef, afterNextRender, inject } from '@angular/core';
import { MotionPreferencesService } from '../../core/platform/motion-preferences.service';

/** Grilles dont les éléments apparaissent en cascade (0,1 s d'écart), comme dans le template. */
const STAGGERED_GRIDS = '.grid4, .values__grid, .assets-grid, .reasons';

/**
 * Apparition au défilement des éléments `.reveal`, `.img-reveal` et `.names` (à poser avec ryReveal).
 * - Le serveur rend l'élément visible : rien n'est caché sans JavaScript.
 * - Dans le navigateur, seul ce qui est sous la ligne de flottaison reçoit `.wait` (pendant que l'écran
 *   de chargement couvre la page), puis le perd quand il arrive à l'écran.
 * - Aucun effet si le visiteur demande moins d'animations.
 */
@Directive({ selector: '[ryReveal]' })
export class RevealDirective {
  constructor() {
    const element: HTMLElement = inject(ElementRef).nativeElement;
    const motion = inject(MotionPreferencesService);
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      if (motion.reducedMotion || !('IntersectionObserver' in window)) {
        return;
      }
      const parent = element.parentElement;
      if (element.classList.contains('reveal') && parent?.matches(STAGGERED_GRIDS)) {
        const siblings = Array.from(parent.children).filter((child) =>
          child.classList.contains('reveal'),
        );
        element.style.transitionDelay = `${siblings.indexOf(element) * 0.1}s`;
      }
      if (element.getBoundingClientRect().top <= window.innerHeight * 0.9) {
        return;
      }
      element.classList.add('wait');
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            element.classList.remove('wait');
            observer.disconnect();
          }
        },
        { threshold: 0.15, rootMargin: '0px 0px -5% 0px' },
      );
      observer.observe(element);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }
}
