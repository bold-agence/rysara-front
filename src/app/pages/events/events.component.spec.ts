import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CURRENT_LANG } from '../../core/i18n/current-lang';
import { EventsComponent } from './events.component';

function render(): HTMLElement {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: CURRENT_LANG, useValue: 'fr' }],
  });
  const fixture = TestBed.createComponent(EventsComponent);
  fixture.detectChanges();
  return fixture.nativeElement;
}

describe('EventsComponent', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends every quote link straight to the contact form, with the event subject', () => {
    const page = render();
    const links = Array.from(page.querySelectorAll<HTMLAnchorElement>('a[href*="sujet="]')).map(
      (link) => link.getAttribute('href'),
    );
    // Trois boutons de la page et celui du bloc « Parlons de votre projet ».
    expect(links).toHaveLength(4);
    expect(links.every((href) => /^\/contact\/?\?sujet=evenement#formulaire$/.test(href!))).toBe(
      true,
    );
  });
});
