import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { ExcursionsComponent } from './excursions.component';

describe('ExcursionsComponent', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('« Contactez-nous » opens the contact form with the stay subject', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: CURRENT_LANG, useValue: 'fr' }],
    });
    const fixture = TestBed.createComponent(ExcursionsComponent);
    fixture.detectChanges();
    const link = (fixture.nativeElement as HTMLElement).querySelector('a.btn')!;
    expect(link.textContent!.trim()).toBe('Contactez-nous');
    expect(link.getAttribute('href')).toMatch(/^\/contact\/?\?sujet=sejour#formulaire$/);
  });
});
