import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MotionPreferencesService } from '../../../core/platform/motion-preferences.service';
import { Review, ReviewScore, ReviewsComponent } from './reviews.component';

/** Témoignages inventés. */
const REVIEWS: Review[] = [
  { quote: '« Premier avis de test. »', author: 'Alice T. · Test' },
  { quote: '« Deuxième avis de test. »', author: 'Bruno T. · Test' },
  { quote: '« Troisième avis de test. »', author: 'Chloé T. · Test' },
];

@Component({
  imports: [ReviewsComponent],
  template: `<section ry-reviews [label]="'Avis'" [reviews]="reviews" [scores]="scores"></section>`,
})
class Host {
  reviews = REVIEWS;
  scores: ReviewScore[] = [];
}

describe('ReviewsComponent', () => {
  let fixture: ComponentFixture<Host>;
  let section: HTMLElement;

  const current = () =>
    Array.from(section.querySelectorAll('.rv figure')).findIndex((f) => f.classList.contains('on'));

  function render(reducedMotion: boolean, scores: ReviewScore[] = []): void {
    TestBed.configureTestingModule({
      providers: [{ provide: MotionPreferencesService, useValue: { reducedMotion } }],
    });
    fixture = TestBed.createComponent(Host);
    fixture.componentInstance.scores = scores;
    fixture.detectChanges();
    section = fixture.nativeElement.querySelector('section');
  }

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows the first review, then the next one every 6.5 s, back to the first', () => {
    render(false);
    expect(current()).toBe(0);
    expect(section.querySelector('.rv')!.getAttribute('aria-live')).toBe('off');

    vi.advanceTimersByTime(6500);
    fixture.detectChanges();
    expect(current()).toBe(1);

    vi.advanceTimersByTime(6500 * 2);
    fixture.detectChanges();
    expect(current()).toBe(0);
  });

  it('pauses while the pointer or the focus is on the reviews', () => {
    render(false);
    section.dispatchEvent(new Event('mouseenter'));
    vi.advanceTimersByTime(6500 * 2);
    fixture.detectChanges();
    expect(current()).toBe(0);

    section.dispatchEvent(new Event('mouseleave'));
    vi.advanceTimersByTime(6500);
    fixture.detectChanges();
    expect(current()).toBe(1);
  });

  it('lets the visitor choose a review with the dots, then announces the changes', () => {
    render(false);
    const dots = section.querySelectorAll<HTMLButtonElement>('.rv-dots button');
    expect(dots).toHaveLength(3);
    expect(dots[0].getAttribute('aria-label')).toBe('Témoignage 1');

    dots[2].click();
    fixture.detectChanges();

    expect(current()).toBe(2);
    expect(dots[2].getAttribute('aria-pressed')).toBe('true');
    expect(dots[0].getAttribute('aria-pressed')).toBe('false');
    expect(section.querySelector('.rv')!.getAttribute('aria-live')).toBe('polite');
  });

  it('does not rotate when the visitor asks for less motion', () => {
    render(true);
    vi.advanceTimersByTime(6500 * 3);
    fixture.detectChanges();
    expect(current()).toBe(0);
  });

  it('shows the scores only when there are some', () => {
    render(true);
    expect(section.querySelector('.scores')).toBeNull();
    expect(section.classList.contains('reviews--scores')).toBe(false);

    TestBed.resetTestingModule();
    render(true, [{ value: '4,0/5', source: 'Source de test' }]);
    expect(section.classList.contains('reviews--scores')).toBe(true);
    expect(section.querySelector('.scores strong')!.textContent).toBe('4,0/5');
  });
});
