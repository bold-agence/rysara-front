import { DestroyRef, Directive, ElementRef, afterNextRender, inject } from '@angular/core';

/** Déplacement (en px) au-delà duquel un appui devient un glissement. */
const DRAG_THRESHOLD = 5;

/**
 * Galerie à faire glisser à la souris (`.hscroll`), comme le template. Au doigt, le défilement
 * horizontal natif suffit. Un clic qui termine un glissement est annulé (pas d'ouverture de lien).
 */
@Directive({ selector: '[ryDragScroll]' })
export class DragScrollDirective {
  constructor() {
    const element: HTMLElement = inject(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      let down = false;
      let moved = false;
      let startX = 0;
      let startScroll = 0;

      const onPointerDown = (event: PointerEvent) => {
        if (event.pointerType !== 'mouse') {
          return;
        }
        down = true;
        moved = false;
        startX = event.clientX;
        startScroll = element.scrollLeft;
      };
      const onPointerMove = (event: PointerEvent) => {
        if (!down) {
          return;
        }
        const dx = event.clientX - startX;
        if (Math.abs(dx) > DRAG_THRESHOLD) {
          moved = true;
          element.classList.add('dragging');
        }
        if (moved) {
          element.scrollLeft = startScroll - dx;
        }
      };
      const onPointerUp = () => {
        if (!down) {
          return;
        }
        down = false;
        element.classList.remove('dragging');
        setTimeout(() => (moved = false), 0);
      };
      const onClick = (event: MouseEvent) => {
        if (moved) {
          event.preventDefault();
          event.stopPropagation();
        }
      };
      const onDragStart = (event: DragEvent) => event.preventDefault();

      element.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      element.addEventListener('click', onClick, true);
      element.addEventListener('dragstart', onDragStart);
      destroyRef.onDestroy(() => {
        element.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        element.removeEventListener('click', onClick, true);
        element.removeEventListener('dragstart', onDragStart);
      });
    });
  }
}
