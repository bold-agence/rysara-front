import { DestroyRef, Directive, ElementRef, afterNextRender, inject } from '@angular/core';

/**
 * Mentions et © du pied de page : centrés (classe `is-stacked`) dès qu'ils passent sur deux lignes.
 * Recalculé quand la fenêtre change de taille et quand les polices sont chargées.
 */
@Directive({ selector: '[ryFooterStack]' })
export class FooterStackDirective {
  constructor() {
    const row: HTMLElement = inject(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const check = () => {
        row.classList.remove('is-stacked');
        const first = row.firstElementChild as HTMLElement | null;
        const last = row.lastElementChild as HTMLElement | null;
        if (first && last && first !== last && last.offsetTop > first.offsetTop + 2) {
          row.classList.add('is-stacked');
        }
      };
      let frame = 0;
      const onResize = () => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(check);
      };
      check();
      window.addEventListener('resize', onResize, { passive: true });
      void document.fonts?.ready.then(check);
      destroyRef.onDestroy(() => window.removeEventListener('resize', onResize));
    });
  }
}
