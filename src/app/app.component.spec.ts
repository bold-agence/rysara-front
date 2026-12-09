import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app.component';
import { LinkNavigationService } from './core/navigation/link-navigation.service';
import { OverlayService } from './core/navigation/overlay.service';
import { PageTransitionService } from './core/navigation/page-transition.service';

describe('AppComponent', () => {
  beforeEach(async () => {
    // Calendrier du panneau « Réserver » : jsdom n'a pas matchMedia.
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter([]),
        // Pas d'écoute des clics du document dans les tests unitaires.
        { provide: LinkNavigationService, useValue: { listen: vi.fn() } },
      ],
    }).compileComponents();
    // Ni écran de chargement ni défilement doux : on vérifie la mise en page seule.
    vi.spyOn(PageTransitionService.prototype, 'start').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.className = '';
  });

  it('renders the shared layout around the page', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('a.skip-link')?.getAttribute('href')).toBe('#top');
    for (const selector of ['#loader', '#header', '#menu', '#book', 'main#top', 'footer#contact']) {
      expect(element.querySelector(selector), selector).not.toBeNull();
    }
    expect(element.querySelector('a.reserve-bar')?.getAttribute('href')).toBe('/reservation');
  });

  it('makes the page inert while the menu is open and closes it with Escape', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();
    const overlay = TestBed.inject(OverlayService);
    overlay.openMenu();
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('main')?.inert).toBe(true);
    expect(element.querySelector('#menu')?.getAttribute('aria-hidden')).toBe('false');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();
    expect(overlay.menuOpen()).toBe(false);
    expect(element.querySelector('main')?.inert).toBe(false);
  });
});
