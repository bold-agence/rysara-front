import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MotionPreferencesService } from '../../../core/platform/motion-preferences.service';
import { ScrollEventsService } from '../../../core/scroll/scroll-events.service';
import { SubnavComponent, SubnavItem } from './subnav.component';

const ITEMS: SubnavItem[] = [
  { id: 'premiere', label: 'Première' },
  { id: 'deuxieme', label: 'Deuxième' },
  { id: 'troisieme', label: 'Troisième' },
];

@Component({
  imports: [SubnavComponent],
  template: `
    <nav ry-subnav [items]="items" aria-label="Rubriques"></nav>
    <section id="premiere"></section>
    <section id="deuxieme"></section>
    <section id="troisieme"></section>
  `,
})
class Host {
  items = ITEMS;
}

describe('SubnavComponent', () => {
  let listener: (() => void) | undefined;
  /** Haut de chaque section par rapport au haut de l'écran. */
  let tops: Record<string, number>;

  beforeEach(() => {
    listener = undefined;
    tops = { premiere: 100, deuxieme: 900, troisieme: 1800 };
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      return { top: tops[this.id] ?? 0 } as DOMRect;
    });
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ScrollEventsService,
          useValue: { listen: (fn: () => void) => (listener = fn) },
        },
        { provide: MotionPreferencesService, useValue: { reducedMotion: true } },
      ],
    });
  });

  afterEach(() => vi.restoreAllMocks());

  function render() {
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    TestBed.tick();
    const links = () =>
      Array.from(fixture.nativeElement.querySelectorAll('nav a')) as HTMLElement[];
    return { fixture, links };
  }

  it('links every section, the first one active before any scroll', () => {
    const { fixture, links } = render();
    expect(links().map((a) => a.getAttribute('href'))).toEqual([
      '#premiere',
      '#deuxieme',
      '#troisieme',
    ]);
    expect(links()[0].classList.contains('on')).toBe(true);
    expect(links()[0].getAttribute('aria-current')).toBe('location');
    expect(links()[1].getAttribute('aria-current')).toBeNull();
    fixture.nativeElement.remove();
  });

  it('follows the section whose top passed 35 % of the screen height', () => {
    const { fixture, links } = render();
    expect(listener).toBeDefined();

    tops = { premiere: -900, deuxieme: window.innerHeight * 0.3, troisieme: 900 };
    listener!();
    fixture.detectChanges();

    expect(links()[1].classList.contains('on')).toBe(true);
    expect(links()[0].classList.contains('on')).toBe(false);
    fixture.nativeElement.remove();
  });
});
