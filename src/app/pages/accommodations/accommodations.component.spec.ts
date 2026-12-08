import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Accommodation } from '../../core/data/accommodation/accommodation.model';
import { testRoom, testStudio } from '../../testing/accommodations';
import { AccommodationsComponent } from './accommodations.component';

function render(accommodations: Accommodation[]): HTMLElement {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { data: of({ accommodations }) } },
    ],
  });
  const fixture = TestBed.createComponent(AccommodationsComponent);
  fixture.detectChanges();
  return fixture.nativeElement;
}

const texts = (root: HTMLElement, selector: string) =>
  Array.from(root.querySelectorAll(selector)).map((node) => node.textContent?.trim());

describe('AccommodationsComponent', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the room cards and the studio cards with their packages', () => {
    const page = render([testRoom({ maxChildren: 1 }), testStudio()]);

    expect(texts(page, '.rcard .label.muted')).toEqual(['Vue sur le jardin · 20 m²']);
    expect(texts(page, '.rcard__facts li')).toEqual([
      'Lit King size',
      '2 adultes et 1 enfant',
      "Douche à l'italienne",
    ]);
    expect(texts(page, '.rcard .price b')).toEqual(['132 500 FCFA']);
    expect(page.querySelector('.rcard__media img')?.getAttribute('alt')).toBe('Couverture');
    expect(page.querySelector('.rcard__btns .btn')?.getAttribute('href')).toBe(
      '/reservation?room=chambre-test',
    );

    expect(texts(page, '.studio__head span')).toEqual(['58 m² · 2 chambres · 2 adultes, 1 enfant']);
    expect(texts(page, '.rates td')).toEqual([
      '540 000 FCFA',
      '1 000 000 FCFA',
      '1 410 000 FCFA',
      '1 600 000 FCFA',
    ]);
    expect(texts(page, '.subnav a')).toEqual(['Chambres & Suites', 'Appartements']);
  });

  it('hides an empty category and its sub-navigation link (hidden accommodations)', () => {
    const page = render([testStudio()]);
    expect(page.querySelector('#chambres')).toBeNull();
    expect(page.querySelector('#appartements')).not.toBeNull();
    expect(texts(page, '.subnav a')).toEqual(['Appartements']);
  });

  it('falls back to the intro when a slug has no teaser', () => {
    const page = render([testRoom()]);
    expect(texts(page, '.rcard .body')).toEqual(['Intro de la chambre.']);
  });
});
