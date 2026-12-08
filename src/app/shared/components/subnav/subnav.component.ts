import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { MotionPreferencesService } from '../../../core/platform/motion-preferences.service';
import { ScrollEventsService } from '../../../core/scroll/scroll-events.service';

/** Une rubrique de la page : identifiant de la section et libellé. */
export interface SubnavItem {
  readonly id: string;
  readonly label: string;
}

/** Une section devient active quand son haut passe au-dessus de 35 % de la hauteur de l'écran. */
const ACTIVE_LINE = 0.35;

/**
 * Sous-navigation fixe sous l'en-tête (Restaurant, Séminaires) : liens vers les sections de la page,
 * rubrique active soulignée. Sur téléphone, la ligne défile pour garder la rubrique active visible.
 * Les clics sur les ancres sont gérés par LinkNavigationService (défilement doux).
 */
@Component({
  selector: 'nav[ry-subnav]',
  templateUrl: './subnav.component.html',
  styleUrl: './subnav.component.css',
  host: { class: 'subnav label' },
})
export class SubnavComponent {
  readonly items = input.required<readonly SubnavItem[]>();
  private readonly spied = signal<string | null>(null);
  /** Rubrique active ; la première tant que rien n'est mesuré (rendu serveur). */
  protected readonly active = computed(() => this.spied() ?? this.items()[0]?.id ?? null);

  private readonly nav: HTMLElement = inject(ElementRef).nativeElement;
  private readonly motion = inject(MotionPreferencesService);
  private lastCentered: string | null = null;

  constructor() {
    const scrollEvents = inject(ScrollEventsService);
    const destroyRef = inject(DestroyRef);
    // Après le premier rendu : les entrées (`items`) et les sections de la page existent.
    afterNextRender(() => scrollEvents.listen(() => this.spy(), destroyRef));
  }

  private spy(): void {
    const items = this.items();
    if (!items.length) {
      return;
    }
    const limit = window.innerHeight * ACTIVE_LINE;
    let current = items[0].id;
    for (const item of items) {
      const section = document.getElementById(item.id);
      if (section && section.getBoundingClientRect().top < limit) {
        current = item.id;
      }
    }
    this.spied.set(current);
    if (current === this.lastCentered || this.nav.scrollWidth <= this.nav.clientWidth) {
      return;
    }
    this.lastCentered = current;
    const link = this.nav.querySelector<HTMLElement>(`a[href="#${current}"]`);
    if (link) {
      this.nav.scrollTo({
        left: Math.max(0, link.offsetLeft - this.nav.clientWidth / 2 + link.offsetWidth / 2),
        behavior: this.motion.reducedMotion ? 'auto' : 'smooth',
      });
    }
  }
}
