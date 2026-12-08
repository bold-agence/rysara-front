import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { Lang } from '../../../core/i18n/route-paths';
import { testRoom, testStudio } from '../../../testing/accommodations';
import { AccommodationCarouselComponent } from './accommodation-carousel.component';

function render(lang: Lang): HTMLElement {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: CURRENT_LANG, useValue: lang }],
  });
  const fixture = TestBed.createComponent(AccommodationCarouselComponent);
  fixture.componentRef.setInput('accommodations', [testRoom({ maxChildren: 1 }), testStudio()]);
  fixture.detectChanges();
  return fixture.nativeElement;
}

describe('AccommodationCarouselComponent', () => {
  it('writes the cards like rysara.js', () => {
    const element = render('fr');
    const cards = element.querySelectorAll('a.card');
    expect(cards.length).toBe(2);
    expect(cards[0].getAttribute('href')).toBe('/accommodation/chambre-test');
    expect(cards[0].querySelector('.card__meta span')?.textContent).toBe('Chambre Test');
    expect(cards[0].querySelector('.card__info span')?.textContent).toBe(
      '20 m² · 2 adultes, 1 enfant',
    );
    expect(cards[0].querySelector('.card__info span:last-child')?.textContent).toBe(
      'dès 132 500 FCFA / nuit',
    );
    expect(cards[1].querySelector('.card__info span:last-child')?.textContent).toBe(
      'dès 540 000 FCFA / sem.',
    );
    expect(cards[1].querySelector('img')?.getAttribute('alt')).toBe('Couverture');
  });

  it('starts like the template before measuring: one dot, the previous arrow hidden', () => {
    const element = render('en');
    expect(element.querySelectorAll('.dots button').length).toBe(1);
    expect(element.querySelector('.dots button')?.getAttribute('aria-current')).toBe('true');
    expect(element.querySelector<HTMLButtonElement>('.arrow--prev')?.disabled).toBe(true);
    expect(element.querySelector<HTMLButtonElement>('.arrow--next')?.disabled).toBe(false);
    expect(element.querySelector('.card__info span:last-child')?.textContent).toBe(
      'dès 132,500 FCFA / nuit',
    );
  });
});
