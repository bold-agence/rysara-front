import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { routerPath } from '../../../core/i18n/route-paths';
import { MotionPreferencesService } from '../../../core/platform/motion-preferences.service';
import {
  DateRangeCalendarComponent,
  IsoDate,
} from '../../../shared/components/date-range-calendar/date-range-calendar.component';

/** Choix proposés, comme dans le template. */
const ROOM_CHOICES = [1, 2, 3, 4] as const;
const ADULT_CHOICES = [1, 2, 3, 4] as const;
const CHILD_CHOICES = [0, 1, 2, 3] as const;

/**
 * Barre de réservation rapide sous la bannière de l'accueil (`.qbook`) : dates (calendrier sur deux
 * mois à partir de 900 px), chambres, adultes, enfants, puis la page Réservation avec ces choix dans
 * l'adresse (`?in=…&out=…&qty=…&ad=…&ch=…`, comme le template).
 */
@Component({
  selector: 'section[ry-quick-booking-bar]',
  imports: [DateRangeCalendarComponent],
  templateUrl: './quick-booking-bar.component.html',
  styleUrl: './quick-booking-bar.component.css',
  host: { class: 'qbook' },
})
export class QuickBookingBarComponent {
  protected readonly roomChoices = ROOM_CHOICES;
  protected readonly adultChoices = ADULT_CHOICES;
  protected readonly childChoices = CHILD_CHOICES;

  protected readonly checkIn = signal<IsoDate>('');
  protected readonly checkOut = signal<IsoDate>('');
  protected readonly rooms = signal(1);
  protected readonly adults = signal(2);
  protected readonly children = signal(0);

  private readonly lang = inject(CURRENT_LANG);
  private readonly router = inject(Router);
  private readonly motion = inject(MotionPreferencesService);
  private readonly locale = this.lang === 'en' ? 'en-GB' : 'fr-FR';
  protected readonly choose = $localize`:@@home.quickBooking.choose:Choisir`;
  protected readonly checkInText = computed(() => this.format(this.checkIn()));
  protected readonly checkOutText = computed(() => this.format(this.checkOut()));

  protected readNumber(event: Event): number {
    return Number((event.target as HTMLSelectElement).value);
  }

  /** Calendrier ouvert : s'il dépasse le bas de l'écran, il y est amené. */
  protected bringIntoView(calendar: HTMLElement): void {
    if (calendar.getBoundingClientRect().bottom > window.innerHeight - 8) {
      calendar.scrollIntoView({
        block: 'nearest',
        behavior: this.motion.reducedMotion ? 'auto' : 'smooth',
      });
    }
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const query: Record<string, string> = {
      in: this.checkIn(),
      out: this.checkOut(),
      qty: String(this.rooms()),
      ad: String(this.adults()),
      ch: String(this.children()),
    };
    const queryParams = Object.fromEntries(Object.entries(query).filter(([, value]) => value));
    void this.router.navigate([routerPath('booking', this.lang)], { queryParams });
  }

  private format(iso: IsoDate): string {
    if (!iso) {
      return this.choose;
    }
    return new Date(`${iso}T12:00:00`).toLocaleDateString(this.locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  }
}
