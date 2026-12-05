import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MotionPreferencesService } from '../../core/platform/motion-preferences.service';
import { RevealDirective } from './reveal.directive';

@Component({
  imports: [RevealDirective],
  template: `<div class="grid4">
    <div class="reveal" ryReveal></div>
    <div class="reveal" ryReveal></div>
  </div>`,
})
class Host {}

/** IntersectionObserver de test : garde le dernier rappel pour simuler l'arrivée à l'écran. */
class FakeObserver {
  static last: FakeObserver | undefined;
  readonly disconnect = vi.fn();
  constructor(readonly callback: IntersectionObserverCallback) {
    FakeObserver.last = this;
  }
  observe(): void {
    // L'arrivée à l'écran est simulée en appelant `callback`.
  }
}

function render(reducedMotion: boolean) {
  TestBed.configureTestingModule({
    providers: [{ provide: MotionPreferencesService, useValue: { reducedMotion } }],
  });
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  TestBed.tick();
  return Array.from(fixture.nativeElement.querySelectorAll('.reveal')) as HTMLElement[];
}

describe('RevealDirective', () => {
  beforeEach(() => {
    FakeObserver.last = undefined;
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    // Éléments sous la ligne de flottaison.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      top: 5000,
    } as DOMRect);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('hides elements below the fold until they reach the screen, with a stagger in grids', () => {
    const [first, second] = render(false);
    expect(first.classList.contains('wait')).toBe(true);
    expect(second.style.transitionDelay).toBe('0.1s');

    const observer = FakeObserver.last!;
    observer.callback(
      [{ isIntersecting: true } as IntersectionObserverEntry],
      observer as unknown as IntersectionObserver,
    );
    expect(second.classList.contains('wait')).toBe(false);
    expect(observer.disconnect).toHaveBeenCalled();
  });

  it('does nothing when reduced motion is requested', () => {
    const elements = render(true);
    expect(elements.some((element) => element.classList.contains('wait'))).toBe(false);
    expect(FakeObserver.last).toBeUndefined();
  });
});
