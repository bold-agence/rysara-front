import { TestBed } from '@angular/core/testing';
import { SmoothScrollService } from '../scroll/smooth-scroll.service';
import { OverlayService } from './overlay.service';

describe('OverlayService', () => {
  let service: OverlayService;
  let smoothScroll: { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> };
  let opener: HTMLButtonElement;

  beforeEach(() => {
    vi.useFakeTimers();
    smoothScroll = { start: vi.fn(), stop: vi.fn() };
    TestBed.configureTestingModule({
      providers: [{ provide: SmoothScrollService, useValue: smoothScroll }],
    });
    service = TestBed.inject(OverlayService);
    opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();
  });

  afterEach(() => {
    service.closeAll(false);
    opener.remove();
    document.body.className = '';
    vi.useRealTimers();
  });

  it('opens the menu, pauses smooth scrolling and focuses the first link', () => {
    const nav = document.createElement('nav');
    nav.id = 'menuNav';
    const link = document.createElement('a');
    link.href = '#';
    nav.append(link);
    document.body.append(nav);

    service.toggleFromMenuButton();
    expect(service.menuOpen()).toBe(true);
    expect(document.body.classList.contains('menu-open')).toBe(true);
    expect(smoothScroll.stop).toHaveBeenCalled();
    vi.advanceTimersByTime(60);
    expect(document.activeElement).toBe(link);
    nav.remove();
  });

  it('never keeps the menu and the booking panel open together', () => {
    service.openMenu();
    service.openBooking();
    expect(service.menuOpen()).toBe(false);
    expect(service.bookingOpen()).toBe(true);
    expect(document.body.classList.contains('menu-open')).toBe(false);
    expect(document.body.classList.contains('book-open')).toBe(true);
  });

  it('closes everything from the menu button and gives the focus back', () => {
    service.openBooking();
    service.toggleFromMenuButton();
    expect(service.anyOpen()).toBe(false);
    expect(document.body.classList.contains('book-open')).toBe(false);
    expect(smoothScroll.start).toHaveBeenCalled();
    expect(document.activeElement).toBe(opener);
  });

  it('does not restart smooth scrolling while the loader covers the page', () => {
    document.body.classList.add('loading');
    service.openMenu();
    service.closeAll(false);
    expect(smoothScroll.start).not.toHaveBeenCalled();
  });
});
