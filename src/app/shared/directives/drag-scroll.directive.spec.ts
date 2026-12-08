import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DragScrollDirective } from './drag-scroll.directive';

@Component({
  imports: [DragScrollDirective],
  template: `<div class="hscroll" ryDragScroll><a href="/photo">Photo</a></div>`,
})
class Host {}

/** Événement de pointeur (jsdom n'a pas toujours PointerEvent). */
function pointer(type: string, clientX: number, pointerType = 'mouse'): Event {
  const event = new MouseEvent(type, { clientX, bubbles: true, cancelable: true });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  return event;
}

describe('DragScrollDirective', () => {
  let gallery: HTMLElement;

  beforeEach(() => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    TestBed.tick();
    gallery = fixture.nativeElement.querySelector('.hscroll');
    gallery.scrollLeft = 200;
  });

  afterEach(() => vi.useRealTimers());

  it('scrolls the gallery while the mouse drags it, and cancels the click that ends the drag', () => {
    gallery.dispatchEvent(pointer('pointerdown', 300));
    window.dispatchEvent(pointer('pointermove', 260));
    expect(gallery.classList.contains('dragging')).toBe(true);
    expect(gallery.scrollLeft).toBe(240);

    window.dispatchEvent(pointer('pointerup', 260));
    expect(gallery.classList.contains('dragging')).toBe(false);
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    gallery.querySelector('a')!.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);

    // Le clic suivant, sans glissement, passe.
    vi.runAllTimers();
    const next = new MouseEvent('click', { bubbles: true, cancelable: true });
    gallery.querySelector('a')!.dispatchEvent(next);
    expect(next.defaultPrevented).toBe(false);
  });

  it('ignores small moves (a simple click) and the finger (native scroll)', () => {
    gallery.dispatchEvent(pointer('pointerdown', 300));
    window.dispatchEvent(pointer('pointermove', 297));
    window.dispatchEvent(pointer('pointerup', 297));
    expect(gallery.scrollLeft).toBe(200);
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    gallery.querySelector('a')!.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);

    gallery.dispatchEvent(pointer('pointerdown', 300, 'touch'));
    window.dispatchEvent(pointer('pointermove', 100, 'touch'));
    expect(gallery.scrollLeft).toBe(200);
  });
});
