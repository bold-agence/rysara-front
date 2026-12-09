import {
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  computed,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { todayInDakar } from '../../../core/booking/booking-query';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';

/** Date au format `AAAA-MM-JJ` (jour local). */
export type IsoDate = string;

/** Ce que le calendrier est en train de choisir : l'arrivée ou le départ. */
export type CalendarMode = 'in' | 'out';

interface CalendarDay {
  readonly iso: IsoDate;
  readonly day: number;
  readonly label: string;
  readonly disabled: boolean;
  readonly today: boolean;
}

interface CalendarMonth {
  readonly key: string;
  readonly title: string;
  readonly blanks: readonly number[];
  readonly days: readonly CalendarDay[];
}

/** Durées du template : fermeture après le choix du départ, puis disparition. */
const CLOSE_AFTER_PICK_MS = 220;
const HIDE_AFTER_CLOSE_MS = 250;
/** Largeur d'écran à partir de laquelle deux mois sont affichés (barre de l'accueil, template). */
const TWO_MONTHS_FROM = 900;

const pad = (value: number) => String(value).padStart(2, '0');
const dateOf = (iso: IsoDate) => new Date(`${iso}T12:00:00`);
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Mois `AAAA-MM` décalé de `offset` mois. */
function shiftMonth(month: string, offset: number): string {
  const total = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + offset;
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}`;
}

/**
 * Calendrier de séjour (`.cal`), le même que dans le template : on choisit l'arrivée, puis le départ ;
 * la période est surlignée (au survol aussi, sur ordinateur). Un ou deux mois selon la largeur.
 * - Ouvert par les boutons de dates de son parent (`open('in' | 'out')`), qui lisent `mode()` pour leur
 *   état (`aria-expanded`, classe `open`) et sont passés dans `triggers` (un appui sur eux ne ferme pas).
 * - Échap le ferme sans fermer ce qui l'entoure ; un appui en dehors le ferme.
 * - Variante sombre (panneau de réservation) : classe `cal--dark` posée par le parent.
 * - Aujourd'hui est le jour de Dakar (celui de l'API) : un jour déjà passé à Dakar n'est pas proposé.
 */
@Component({
  selector: 'div[ry-date-range-calendar]',
  exportAs: 'ryDateRangeCalendar',
  templateUrl: './date-range-calendar.component.html',
  styleUrl: './date-range-calendar.component.css',
  host: {
    class: 'cal',
    role: 'dialog',
    '[hidden]': '!rendered()',
    '[class.open]': 'shown()',
    '(mouseover)': 'onHover($event)',
  },
})
export class DateRangeCalendarComponent {
  readonly checkIn = model<IsoDate>('');
  readonly checkOut = model<IsoDate>('');
  /** Boutons qui ouvrent le calendrier (le focus y revient à la fermeture). */
  readonly triggers = input<{ in: HTMLElement; out: HTMLElement } | null>(null);
  /** Largeur d'écran (px) à partir de laquelle deux mois sont affichés ; 0 : toujours un seul mois. */
  readonly twoMonthsFrom = input(TWO_MONTHS_FROM);
  /**
   * Page Réservation (template) : sur deux mois, le départ choisi dans un autre mois laisse l'arrivée
   * à l'écran (le mois d'arrivée vient en premier), et le nombre de mois suit la largeur pendant que
   * le calendrier est ouvert.
   */
  readonly keepArrivalInView = input(false);
  /** Après l'ouverture : le parent peut amener le calendrier à l'écran. */
  readonly opened = output<HTMLElement>();

  private readonly lang = inject(CURRENT_LANG);
  private readonly locale = this.lang === 'en' ? 'en-GB' : 'fr-FR';
  protected readonly labels =
    this.lang === 'en'
      ? {
          weekdays: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
          nights: ['night', 'nights'],
        }
      : {
          weekdays: ['L', 'M', 'M', 'J', 'V', 'S', 'D'],
          nights: ['nuit', 'nuits'],
        };
  protected readonly texts = {
    previous: $localize`:@@shared.calendar.previous:Mois précédent`,
    next: $localize`:@@shared.calendar.next:Mois suivant`,
    clear: $localize`:@@shared.calendar.clear:Effacer`,
    done: $localize`:@@shared.calendar.done:Valider`,
  };

  private readonly modeState = signal<CalendarMode | null>(null);
  /** Choix en cours, ou `null` si le calendrier est fermé. */
  readonly mode = this.modeState.asReadonly();
  /** Dans la page (attribut `hidden` retiré), puis visible (classe `open`). */
  protected readonly rendered = signal(false);
  protected readonly shown = signal(false);
  private readonly firstMonth = signal('');
  private readonly monthCount = signal(1);
  private readonly hovered = signal<IsoDate | null>(null);
  private readonly today = signal(todayInDakar());

  protected readonly canGoBack = computed(() => this.firstMonth() > this.today().slice(0, 7));
  protected readonly months = computed<CalendarMonth[]>(() => {
    if (!this.firstMonth()) {
      return [];
    }
    const today = this.today();
    return Array.from({ length: this.monthCount() }, (_, index) => {
      const key = shiftMonth(this.firstMonth(), index);
      const year = Number(key.slice(0, 4));
      const month = Number(key.slice(5, 7)) - 1;
      const first = new Date(year, month, 1);
      const length = new Date(year, month + 1, 0).getDate();
      const days = Array.from({ length }, (_, d) => {
        const iso = `${key}-${pad(d + 1)}`;
        return {
          iso,
          day: d + 1,
          label: capitalize(
            dateOf(iso).toLocaleDateString(this.locale, {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            }),
          ),
          disabled: iso < today,
          today: iso === today,
        };
      });
      return {
        key,
        title: capitalize(
          first.toLocaleDateString(this.locale, { month: 'long', year: 'numeric' }),
        ),
        blanks: Array.from({ length: (first.getDay() + 6) % 7 }, (_, i) => i),
        days,
      };
    });
  });

  /** Fin de la période surlignée : le départ choisi, ou le jour survolé pendant le choix du départ. */
  private readonly rangeEnd = computed(() => {
    const out = this.checkOut();
    if (out) {
      return out;
    }
    const hovered = this.hovered();
    return this.mode() === 'out' && this.checkIn() && hovered && hovered > this.checkIn()
      ? hovered
      : '';
  });

  protected readonly info = computed(() => {
    const checkIn = this.checkIn();
    const checkOut = this.checkOut();
    if (this.mode() === 'in' || !checkIn) {
      return $localize`:@@shared.calendar.pickIn:Choisissez votre date d'arrivée`;
    }
    if (!checkOut) {
      const date = this.longDate(checkIn);
      return $localize`:@@shared.calendar.pickOut:Arrivée le ${date}:date: — choisissez votre départ`;
    }
    const nights = Math.round((dateOf(checkOut).getTime() - dateOf(checkIn).getTime()) / 864e5);
    const from = this.longDate(checkIn);
    const to = this.longDate(checkOut);
    const count = `${nights} ${this.labels.nights[nights > 1 ? 1 : 0]}`;
    return $localize`:@@shared.calendar.range:Du ${from}:from: au ${to}:to: · ${count}:nights:`;
  });

  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly hoverEnabled: boolean;
  private hideTimer: ReturnType<typeof setTimeout> | undefined;
  private pickTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
    this.hoverEnabled = isBrowser && matchMedia('(hover: hover)').matches;
    if (!isBrowser) {
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      const triggers = this.triggers();
      if (
        this.mode() &&
        !this.host.contains(target) &&
        !triggers?.in.contains(target) &&
        !triggers?.out.contains(target)
      ) {
        this.close();
      }
    };
    // Échap ferme d'abord le calendrier (phase de capture), pas le panneau ou le menu autour.
    const onKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && this.mode()) {
        event.stopPropagation();
        this.close(true);
      }
    };
    // Largeur qui change pendant que le calendrier est ouvert (rotation, fenêtre) : un ou deux mois.
    const onResize = () => {
      if (this.mode() && this.keepArrivalInView()) {
        this.monthCount.set(this.monthsForWidth());
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeydown, true);
    window.addEventListener('resize', onResize, { passive: true });
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeydown, true);
      window.removeEventListener('resize', onResize);
      clearTimeout(this.hideTimer);
      clearTimeout(this.pickTimer);
    });
  }

  /** Bouton « Arrivée » ou « Départ » : ouvre le calendrier, ou le ferme s'il choisit déjà cette date. */
  toggle(mode: CalendarMode): void {
    if (this.mode() === mode) {
      this.close();
      return;
    }
    this.open(mode === 'out' && !this.checkIn() ? 'in' : mode);
  }

  open(mode: CalendarMode): void {
    const today = todayInDakar();
    this.today.set(today);
    const count = this.monthsForWidth();
    const checkIn = this.checkIn();
    const checkOut = this.checkOut();
    const base = mode === 'out' && checkOut ? checkOut : checkIn || today;
    let month = base.slice(0, 7);
    if (
      this.keepArrivalInView() &&
      mode === 'out' &&
      count === 2 &&
      checkIn &&
      checkOut &&
      checkOut.slice(0, 7) !== checkIn.slice(0, 7)
    ) {
      month = checkIn.slice(0, 7);
    }
    this.firstMonth.set(month < today.slice(0, 7) ? today.slice(0, 7) : month);
    this.monthCount.set(count);
    this.modeState.set(mode);
    clearTimeout(this.hideTimer);
    this.rendered.set(true);
    requestAnimationFrame(() => {
      this.shown.set(true);
      this.opened.emit(this.host);
    });
  }

  /** Ferme le calendrier ; `focus` : le focus revient au bouton de la date choisie. */
  close(focus = false): void {
    const was = this.mode();
    if (!was) {
      return;
    }
    this.modeState.set(null);
    this.shown.set(false);
    this.hovered.set(null);
    this.hideTimer = setTimeout(() => {
      if (!this.mode()) {
        this.rendered.set(false);
      }
    }, HIDE_AFTER_CLOSE_MS);
    if (focus) {
      this.triggers()?.[was].focus({ preventScroll: true });
    }
  }

  protected isEdge(iso: IsoDate): boolean {
    return iso === this.checkIn() || iso === this.rangeEnd();
  }

  protected inRange(iso: IsoDate): boolean {
    const checkIn = this.checkIn();
    const end = this.rangeEnd();
    return !!checkIn && !!end && iso > checkIn && iso < end;
  }

  protected changeMonth(offset: number): void {
    this.firstMonth.set(shiftMonth(this.firstMonth(), offset));
  }

  protected clear(): void {
    this.checkIn.set('');
    this.checkOut.set('');
    this.modeState.set('in');
  }

  protected pick(iso: IsoDate): void {
    const checkIn = this.checkIn();
    if (this.mode() === 'out' && checkIn && iso > checkIn) {
      this.checkOut.set(iso);
      clearTimeout(this.pickTimer);
      this.pickTimer = setTimeout(() => this.close(true), CLOSE_AFTER_PICK_MS);
      return;
    }
    this.checkIn.set(iso);
    if (this.checkOut() && this.checkOut() <= iso) {
      this.checkOut.set('');
    }
    this.modeState.set('out');
  }

  protected onHover(event: MouseEvent): void {
    if (!this.hoverEnabled || this.mode() !== 'out' || !this.checkIn() || this.checkOut()) {
      return;
    }
    const day = (event.target as HTMLElement).closest<HTMLElement>('.cal__d');
    if (day?.dataset['d']) {
      this.hovered.set(day.dataset['d']);
    }
  }

  private monthsForWidth(): number {
    const from = this.twoMonthsFrom();
    return from > 0 && window.innerWidth >= from ? 2 : 1;
  }

  private longDate(iso: IsoDate): string {
    return dateOf(iso).toLocaleDateString(this.locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }
}
