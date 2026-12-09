import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { MotionPreferencesService } from '../platform/motion-preferences.service';
import { ScrollEventsService } from '../scroll/scroll-events.service';
import { SmoothScrollService } from '../scroll/smooth-scroll.service';
import { OverlayService } from './overlay.service';
import { PageTransitionService } from './page-transition.service';

@Component({ template: '' })
class BlankPage {}

describe('PageTransitionService', () => {
  let service: PageTransitionService;
  let router: Router;
  let overlay: { closeAll: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    vi.useFakeTimers();
    overlay = { closeAll: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', component: BlankPage },
          { path: 'autre', component: BlankPage },
        ]),
        // Moins d'animations : le rideau se lève sans attendre.
        { provide: MotionPreferencesService, useValue: { reducedMotion: true } },
        {
          provide: SmoothScrollService,
          useValue: {
            init: vi.fn(() => Promise.resolve()),
            start: vi.fn(),
            stop: vi.fn(),
            jumpToTop: vi.fn(),
            scrollToAnchor: vi.fn(),
          },
        },
        { provide: ScrollEventsService, useValue: { refresh: vi.fn() } },
        { provide: OverlayService, useValue: overlay },
      ],
    });
    service = TestBed.inject(PageTransitionService);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    document.body.className = '';
    sessionStorage.clear();
    vi.useRealTimers();
  });

  it('keeps a panel opened before the end of the first navigation, closes it on a page change', async () => {
    service.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(document.body.classList.contains('ready')).toBe(true);

    // Navigation initiale terminée après le lever du rideau : le panneau déjà ouvert reste ouvert.
    await router.navigateByUrl('/');
    expect(overlay.closeAll).not.toHaveBeenCalled();

    await router.navigateByUrl('/autre');
    expect(overlay.closeAll).toHaveBeenCalledTimes(1);
  });
});
