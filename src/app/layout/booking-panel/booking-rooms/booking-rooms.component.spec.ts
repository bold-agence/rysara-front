import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { AccommodationCatalogService } from '../../../core/data/accommodation/accommodation-catalog.service';
import {
  Accommodation,
  AccommodationCategory,
} from '../../../core/data/accommodation/accommodation.model';
import { OverlayService } from '../../../core/navigation/overlay.service';
import { testRoom, testStudio } from '../../../testing/accommodations';
import { BookingRoomsComponent } from './booking-rooms.component';

@Component({
  imports: [BookingRoomsComponent],
  template: `<div
    ry-booking-rooms
    [activeCategory]="category()"
    [selected]="selected()"
    (loaded)="loaded = $event"
    (choose)="chosen = $event"
  ></div>`,
})
class Host {
  readonly category = signal<AccommodationCategory>('ROOM');
  readonly selected = signal('');
  loaded: Accommodation[] | null = null;
  chosen: Accommodation | null = null;
}

describe('BookingRoomsComponent', () => {
  const bookingOpen = signal(false);

  function render(online: () => Observable<Accommodation[]>) {
    TestBed.configureTestingModule({
      providers: [
        { provide: AccommodationCatalogService, useValue: { online: vi.fn(online) } },
        { provide: OverlayService, useValue: { bookingOpen } },
      ],
    });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it('lists the online accommodations of each category with their starting price', () => {
    const { fixture, element } = render(() =>
      of([
        testRoom(),
        testRoom({ slug: 'autre', name: { fr: 'Autre', en: 'Other' } }),
        testStudio(),
      ]),
    );
    const lists = element.querySelectorAll('ul');
    expect(lists.length).toBe(2);
    expect(lists[0].classList.contains('on')).toBe(true);
    expect(lists[0].getAttribute('aria-label')).toBe('Chambres & Suites');
    expect(lists[0].querySelector('small')?.textContent).toBe('dès 132 500 FCFA / nuit');
    expect(lists[1].querySelector('small')?.textContent).toBe('dès 540 000 FCFA / semaine');
    expect(fixture.componentInstance.loaded?.length).toBe(3);

    fixture.componentInstance.category.set('STUDIO');
    fixture.componentInstance.selected.set('studio-test');
    fixture.detectChanges();
    expect(lists[1].classList.contains('on')).toBe(true);
    expect(lists[1].querySelector('button')?.getAttribute('aria-pressed')).toBe('true');

    lists[0].querySelector('button')!.click();
    expect(fixture.componentInstance.chosen?.slug).toBe('chambre-test');
  });

  it('leaves out a category without online accommodation', () => {
    const { element } = render(() => of([testStudio()]));
    expect(element.querySelectorAll('ul').length).toBe(1);
    expect(element.querySelector('ul')?.getAttribute('aria-label')).toBe('Appartements');
  });

  it('tries again when the panel opens after an API failure', () => {
    let calls = 0;
    const { fixture, element } = render(() =>
      ++calls === 1 ? throwError(() => new Error('offline')) : of([testRoom()]),
    );
    expect(element.querySelectorAll('li').length).toBe(0);
    bookingOpen.set(true);
    fixture.detectChanges();
    expect(calls).toBe(2);
    expect(element.querySelectorAll('li').length).toBe(1);
    bookingOpen.set(false);
  });
});
