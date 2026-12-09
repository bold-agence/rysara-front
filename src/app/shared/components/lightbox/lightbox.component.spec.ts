import { Component, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { OverlayService } from '../../../core/navigation/overlay.service';
import { MotionPreferencesService } from '../../../core/platform/motion-preferences.service';
import { SmoothScrollService } from '../../../core/scroll/smooth-scroll.service';
import { LightboxComponent, LightboxItem } from './lightbox.component';

const ITEMS: LightboxItem[] = [
  { src: '/assets/test-1.webp', alt: 'Photo de test 1' },
  { src: '/assets/test-2.webp', alt: 'Photo de test 2' },
  { src: '/assets/test-3.webp', alt: 'Photo de test 3' },
];

@Component({
  imports: [LightboxComponent],
  template: `
    <a href="/assets/test-1.webp" class="opener">Photo</a>
    <div ry-lightbox [items]="items" [document]="true"></div>
  `,
})
class Host {
  items = ITEMS;
  readonly lightbox = viewChild.required(LightboxComponent);
}

describe('LightboxComponent', () => {
  let fixture: ComponentFixture<Host>;
  let box: HTMLElement;
  const smoothScroll = { stop: vi.fn(), start: vi.fn() };

  const counter = () => box.querySelector('.lb__top span')!.textContent;
  const image = () => box.querySelector('.lb__stage img')!;
  const key = (name: string, init: KeyboardEventInit = {}) => {
    box.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, ...init }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    smoothScroll.stop.mockClear();
    smoothScroll.start.mockClear();
    TestBed.configureTestingModule({
      providers: [
        { provide: MotionPreferencesService, useValue: { reducedMotion: true } },
        { provide: SmoothScrollService, useValue: smoothScroll },
        { provide: OverlayService, useValue: { anyOpen: () => false } },
      ],
    });
    fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    box = fixture.nativeElement.querySelector('.lb');
  });

  afterEach(() => {
    vi.useRealTimers();
    fixture.nativeElement.remove();
  });

  it('is a closed, inert modal dialog until opened', () => {
    expect(box.getAttribute('role')).toBe('dialog');
    expect(box.getAttribute('aria-modal')).toBe('true');
    expect(box.classList.contains('lb--doc')).toBe(true);
    expect(box.classList.contains('open')).toBe(false);
    expect(box.inert).toBe(true);
  });

  it('opens on a photo, moves with the arrows (looping) and stops the smooth scroll', () => {
    fixture.componentInstance.lightbox().open(1, false);
    fixture.detectChanges();

    expect(box.classList.contains('open')).toBe(true);
    expect(box.inert).toBe(false);
    expect(counter()).toBe('2 / 3');
    expect(image().getAttribute('src')).toBe('/assets/test-2.webp');
    expect(box.querySelector('.lb__cap')!.textContent).toBe('Photo de test 2');
    expect(smoothScroll.stop).toHaveBeenCalled();

    key('ArrowRight');
    key('ArrowRight');
    expect(counter()).toBe('1 / 3');
    key('ArrowLeft');
    expect(counter()).toBe('3 / 3');
  });

  it('closes with Escape and gives the focus back to the link when opened with the keyboard', () => {
    // Temps simulé : le focus va à « Fermer » à l'image d'animation suivante, qu'on déclenche
    // nous-mêmes (aucune attente réelle).
    vi.useFakeTimers({
      toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout'],
    });
    const opener = fixture.nativeElement.querySelector('a.opener') as HTMLElement;
    opener.focus();
    fixture.componentInstance.lightbox().open(0, true);
    fixture.detectChanges();
    vi.advanceTimersToNextFrame();
    expect(document.activeElement?.textContent?.trim()).toBe('Fermer');

    key('Escape');

    expect(box.classList.contains('open')).toBe(false);
    expect(smoothScroll.start).toHaveBeenCalled();
    expect(document.activeElement).toBe(opener);
  });

  it('keeps the focus inside with Tab', () => {
    fixture.componentInstance.lightbox().open(0, false);
    fixture.detectChanges();
    const buttons = Array.from(box.querySelectorAll('button'));
    buttons[buttons.length - 1].focus();

    key('Tab');
    expect(document.activeElement).toBe(buttons[0]);
    key('Tab', { shiftKey: true });
    expect(document.activeElement).toBe(buttons[buttons.length - 1]);
  });

  it('closes on a click beside the photo, not on the photo', () => {
    fixture.componentInstance.lightbox().open(0, false);
    fixture.detectChanges();

    image().dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(box.classList.contains('open')).toBe(true);

    box.querySelector('.lb__stage')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(box.classList.contains('open')).toBe(false);
  });
});
