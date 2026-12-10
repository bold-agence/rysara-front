import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { MotionPreferencesService } from '../platform/motion-preferences.service';
import { ScrollEventsService } from '../scroll/scroll-events.service';
import { SmoothScrollService } from '../scroll/smooth-scroll.service';
import { OverlayService } from './overlay.service';
import { pageTransitionGuard } from './page-transition.guard';
import { PageTransitionService, TRANSITION_TIMINGS } from './page-transition.service';

@Component({ template: '' })
class BlankPage {}

/** Appel de défilement, avec l'état du rideau au moment de l'appel. */
interface ScrollCall {
  readonly anchor: string | null;
  readonly covered: boolean;
}

describe('PageTransitionService', () => {
  let service: PageTransitionService;
  let router: Router;
  let overlay: { closeAll: ReturnType<typeof vi.fn> };
  let calls: ScrollCall[];

  function setup(reducedMotion: boolean): void {
    calls = [];
    overlay = { closeAll: vi.fn() };
    const record = (anchor: string | null) =>
      calls.push({ anchor, covered: !service.loaderDone() });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: '',
            canActivateChild: [pageTransitionGuard],
            children: [
              { path: '', component: BlankPage },
              { path: 'autre', component: BlankPage },
            ],
          },
        ]),
        { provide: MotionPreferencesService, useValue: { reducedMotion } },
        {
          provide: SmoothScrollService,
          useValue: {
            init: vi.fn(() => Promise.resolve()),
            start: vi.fn(),
            stop: vi.fn(),
            jumpToTop: vi.fn(() => record(null)),
            jumpTo: vi.fn(),
            anchorTop: vi.fn(() => 0),
            scrollToAnchor: vi.fn((id: string) => {
              record(id);
              return true;
            }),
          },
        },
        { provide: ScrollEventsService, useValue: { refresh: vi.fn() } },
        { provide: OverlayService, useValue: overlay },
      ],
    });
    service = TestBed.inject(PageTransitionService);
    router = TestBed.inject(Router);
  }

  beforeEach(() => vi.useFakeTimers());

  afterEach(() => {
    document.body.className = '';
    sessionStorage.clear();
    history.replaceState(null, '', '/');
    vi.useRealTimers();
  });

  it('keeps a panel opened before the end of the first navigation, closes it on a page change', async () => {
    // Moins d'animations : le rideau se lève sans attendre.
    setup(true);
    service.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(document.body.classList.contains('ready')).toBe(true);

    // Navigation initiale terminée après le lever du rideau : le panneau déjà ouvert reste ouvert.
    await router.navigateByUrl('/');
    expect(overlay.closeAll).not.toHaveBeenCalled();

    await router.navigateByUrl('/autre');
    TestBed.tick();
    expect(overlay.closeAll).toHaveBeenCalledTimes(1);
  });

  it('opens on the anchor of the address: placed under the loader, never at the top', async () => {
    history.replaceState(null, '', '/#histoire');
    setup(false);
    service.start();
    expect(calls).toEqual([{ anchor: 'histoire', covered: true }]);

    await vi.advanceTimersByTimeAsync(TRANSITION_TIMINGS.firstVisit);
    expect(service.loaderDone()).toBe(true);
    // Encore une fois juste avant le lever du rideau, sans délai après.
    expect(calls).toEqual([
      { anchor: 'histoire', covered: true },
      { anchor: 'histoire', covered: true },
    ]);
    await vi.advanceTimersByTimeAsync(TRANSITION_TIMINGS.firstVisitFallback);
    expect(calls).toHaveLength(2);
  });

  it('opens another page on its section while the curtain still covers it', async () => {
    setup(false);
    service.start();
    await router.navigateByUrl('/');
    await vi.advanceTimersByTimeAsync(TRANSITION_TIMINGS.firstVisitFallback);
    calls.length = 0;

    const navigation = router.navigateByUrl('/autre#salle');
    await vi.advanceTimersByTimeAsync(TRANSITION_TIMINGS.curtain);
    await navigation;
    TestBed.tick();
    expect(service.loaderDone()).toBe(false);
    // Sous le rideau : en haut (page quittée), puis sur la section dès l'affichage.
    expect(calls).toEqual([
      { anchor: null, covered: true },
      { anchor: 'salle', covered: true },
    ]);

    await vi.advanceTimersByTimeAsync(TRANSITION_TIMINGS.nextVisit);
    expect(service.loaderDone()).toBe(true);
    expect(calls.at(-1)).toEqual({ anchor: 'salle', covered: true });
    expect(calls.every((call) => call.covered)).toBe(true);
  });

  it('jumps straight to the section of another page with reduced motion', async () => {
    setup(true);
    service.start();
    await router.navigateByUrl('/');
    await vi.advanceTimersByTimeAsync(0);
    calls.length = 0;

    await router.navigateByUrl('/autre#salle');
    TestBed.tick();
    expect(calls).toEqual([{ anchor: 'salle', covered: false }]);
  });
});
