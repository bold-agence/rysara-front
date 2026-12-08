import { Component, signal, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { DateRangeCalendarComponent } from './date-range-calendar.component';

@Component({
  imports: [DateRangeCalendarComponent],
  template: `
    <button #inButton type="button" class="in">Arrivée</button>
    <button #outButton type="button" class="out">Départ</button>
    <div
      ry-date-range-calendar
      [(checkIn)]="checkIn"
      [(checkOut)]="checkOut"
      [triggers]="{ in: inButton, out: outButton }"
    ></div>
    <p class="outside">Ailleurs</p>
  `,
})
class Host {
  readonly checkIn = signal('');
  readonly checkOut = signal('');
  readonly calendar = viewChild.required(DateRangeCalendarComponent);
}

describe('DateRangeCalendarComponent', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;
  let element: HTMLElement;

  const day = (iso: string) =>
    element.querySelector<HTMLButtonElement>(`.cal__d[data-d="${iso}"]`)!;
  const render = () => {
    vi.advanceTimersToNextFrame();
    fixture.detectChanges();
  };

  beforeEach(() => {
    vi.useFakeTimers();
    // Mercredi 15 janvier 2031, midi.
    vi.setSystemTime(new Date(2031, 0, 15, 12));
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({ providers: [{ provide: CURRENT_LANG, useValue: 'fr' }] });
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    element = fixture.nativeElement;
    document.body.appendChild(element);
    fixture.detectChanges();
  });

  afterEach(() => {
    element.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('stays hidden until opened, then shows two months from the current one on a wide screen', () => {
    const calendar = element.querySelector<HTMLElement>('.cal')!;
    expect(calendar.hidden).toBe(true);

    host.calendar().open('in');
    render();

    expect(calendar.hidden).toBe(false);
    expect(calendar.classList.contains('open')).toBe(true);
    const titles = Array.from(element.querySelectorAll('.cal__title')).map((t) => t.textContent);
    expect(titles).toEqual(['Janvier 2031', 'Février 2031']);
    expect(day('2031-01-14').disabled).toBe(true);
    expect(day('2031-01-15').classList.contains('is-today')).toBe(true);
    expect(element.querySelector<HTMLButtonElement>('.cal__prev')!.disabled).toBe(true);
    expect(element.querySelector('.cal__info')!.textContent).toContain("date d'arrivée");
  });

  it('picks the check-in, then the check-out, highlights the stay and closes', () => {
    host.calendar().open('in');
    render();

    day('2031-01-20').click();
    fixture.detectChanges();
    expect(host.checkIn()).toBe('2031-01-20');
    expect(host.calendar().mode()).toBe('out');
    expect(element.querySelector('.cal__info')!.textContent).toContain('choisissez votre départ');

    // Un jour avant l'arrivée remplace l'arrivée.
    day('2031-01-18').click();
    fixture.detectChanges();
    expect(host.checkIn()).toBe('2031-01-18');
    expect(host.checkOut()).toBe('');

    day('2031-01-21').click();
    fixture.detectChanges();
    expect(host.checkOut()).toBe('2031-01-21');
    expect(day('2031-01-19').classList.contains('is-rng')).toBe(true);
    expect(day('2031-01-18').getAttribute('aria-pressed')).toBe('true');
    expect(element.querySelector('.cal__info')!.textContent).toContain('3 nuits');

    vi.advanceTimersByTime(220);
    fixture.detectChanges();
    expect(host.calendar().mode()).toBeNull();
    expect(document.activeElement).toBe(element.querySelector('button.out'));
    vi.advanceTimersByTime(250);
    fixture.detectChanges();
    expect(element.querySelector<HTMLElement>('.cal')!.hidden).toBe(true);
  });

  it('opens on the check-in when the check-out is asked first', () => {
    host.calendar().toggle('out');
    expect(host.calendar().mode()).toBe('in');
    host.calendar().toggle('in');
    expect(host.calendar().mode()).toBeNull();
  });

  it('closes with Escape without letting the key reach what surrounds it', () => {
    const outer = vi.fn();
    document.addEventListener('keydown', outer);
    host.calendar().open('in');
    render();

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    expect(host.calendar().mode()).toBeNull();
    expect(outer).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(element.querySelector('button.in'));
    document.removeEventListener('keydown', outer);
  });

  it('closes on a press outside, but not on its own date buttons', () => {
    host.calendar().open('in');
    render();

    element.querySelector('button.out')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(host.calendar().mode()).toBe('in');

    element.querySelector('.outside')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(host.calendar().mode()).toBeNull();
  });

  it('clears both dates and goes back to the check-in', () => {
    host.checkIn.set('2031-01-20');
    host.checkOut.set('2031-01-22');
    fixture.detectChanges();
    host.calendar().open('out');
    render();

    element.querySelector<HTMLButtonElement>('.cal__act .link')!.click();
    fixture.detectChanges();

    expect(host.checkIn()).toBe('');
    expect(host.checkOut()).toBe('');
    expect(host.calendar().mode()).toBe('in');
  });
});
