import { DestroyRef, Directive, ElementRef, afterNextRender, inject, input } from '@angular/core';
import { MotionPreferencesService } from '../../core/platform/motion-preferences.service';
import { ScrollEventsService } from '../../core/scroll/scroll-events.service';

/** Vitesses du template : fond des bandeaux (parallaxe) et photos qui glissent doucement. */
const SPEEDS = { parallax: -0.08, drift: -0.06 } as const;

/**
 * Parallaxe du template, calée sur le défilement (doux ou natif) :
 * - `ryParallax` (par défaut) : le fond d'un bandeau se décale de −0,08 × la distance au centre de
 *   l'écran ;
 * - `ryParallax="drift"` : une photo glisse de −0,06, agrandie à 108 % pour ne pas laisser de vide.
 * Ordinateur seulement : rien au doigt (la barre d'adresse change la hauteur de l'écran) ni quand le
 * visiteur demande moins d'animations.
 */
@Directive({ selector: '[ryParallax]' })
export class ParallaxDirective {
  readonly ryParallax = input<'parallax' | 'drift' | ''>('');

  constructor() {
    const element: HTMLElement = inject(ElementRef).nativeElement;
    const motion = inject(MotionPreferencesService);
    const scrollEvents = inject(ScrollEventsService);
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const still = matchMedia('(hover: none), (pointer: coarse)').matches;
      if (motion.reducedMotion || still) {
        return;
      }
      const drift = this.ryParallax() === 'drift';
      const speed = drift ? SPEEDS.drift : SPEEDS.parallax;
      scrollEvents.listen(() => {
        const frame = element.parentElement?.getBoundingClientRect();
        const height = window.innerHeight;
        if (!frame || frame.bottom <= 0 || frame.top >= height) {
          return;
        }
        const offset = ((frame.top + frame.height / 2 - height / 2) * speed).toFixed(1);
        element.style.transform = `translate3d(0,${offset}px,0)${drift ? ' scale(1.08)' : ''}`;
      }, destroyRef);
    });
  }
}
