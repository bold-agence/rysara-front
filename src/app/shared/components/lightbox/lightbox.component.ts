import {
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { OverlayService } from '../../../core/navigation/overlay.service';
import { MotionPreferencesService } from '../../../core/platform/motion-preferences.service';
import { SmoothScrollService } from '../../../core/scroll/smooth-scroll.service';

/** Une photo agrandissable : fichier affiché en grand et texte alternatif (aussi la légende). */
export interface LightboxItem {
  readonly src: string;
  readonly alt: string;
}

/** Fondu entre deux photos (valeur du template). */
const FADE_MS = 150;
/** Glissement du doigt (px) qui fait passer à la photo suivante. */
const SWIPE_DISTANCE = 50;

/**
 * Agrandissement des photos (`.lb`) : compteur, « Fermer », photo précédente / suivante, légende.
 * - Clavier : Échap ferme, flèches gauche / droite, le focus reste dans la fenêtre (Tab boucle) et
 *   revient au lien d'origine à la fermeture si elle a été ouverte au clavier.
 * - Doigt : glisser à gauche ou à droite. Clic à côté de la photo : fermeture.
 * - `document` : pages du menu, affichées en grand et lues en défilant (`.lb--doc`).
 * Le défilement doux est arrêté pendant l'ouverture.
 */
@Component({
  selector: 'div[ry-lightbox]',
  templateUrl: './lightbox.component.html',
  styleUrl: './lightbox.component.css',
  host: {
    class: 'lb',
    role: 'dialog',
    'aria-modal': 'true',
    '[attr.aria-label]': 'labels.photos',
    '[class.open]': 'isOpen()',
    '[class.lb--doc]': 'document()',
    '[inert]': '!isOpen()',
    '(click)': 'onBackdropClick($event)',
    '(touchstart)': 'onTouchStart($event)',
    '(touchend)': 'onTouchEnd($event)',
    '(keydown)': 'onKeydown($event)',
  },
})
export class LightboxComponent {
  readonly items = input.required<readonly LightboxItem[]>();
  readonly document = input(false);

  protected readonly labels = {
    photos: $localize`:@@shared.lightbox.label:Photos`,
    close: $localize`:@@shared.lightbox.close:Fermer`,
    previous: $localize`:@@shared.lightbox.previous:Photo précédente`,
    next: $localize`:@@shared.lightbox.next:Photo suivante`,
  };
  protected readonly isOpen = signal(false);
  protected readonly index = signal(0);
  /** Photo affichée (changée après le fondu) et son opacité. */
  protected readonly shown = signal<LightboxItem | null>(null);
  protected readonly visible = signal(false);
  protected readonly counter = computed(() => `${this.index() + 1} / ${this.items().length}`);

  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly closeButton = viewChild.required<ElementRef<HTMLButtonElement>>('closeButton');
  private readonly motion = inject(MotionPreferencesService);
  private readonly smoothScroll = inject(SmoothScrollService);
  private readonly overlay = inject(OverlayService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private opener: HTMLElement | null = null;
  private byKeyboard = false;
  private touchX: number | null = null;
  private fadeTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    if (!this.isBrowser) {
      return;
    }
    // Échap et flèches, même si le focus n'est pas dans la fenêtre (ouverture à la souris).
    const onKeydown = (event: KeyboardEvent) => {
      if (this.isOpen() && !this.host.contains(event.target as Node)) {
        this.onKeydown(event);
      }
    };
    document.addEventListener('keydown', onKeydown);
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('keydown', onKeydown);
      clearTimeout(this.fadeTimer);
      if (this.isOpen()) {
        this.smoothScroll.start();
      }
    });
  }

  /** Ouvre la photo `index`. `keyboard` : ouverture au clavier (Entrée), le focus va à « Fermer ». */
  open(index: number, keyboard: boolean): void {
    this.byKeyboard = keyboard;
    this.opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.show(index);
    this.isOpen.set(true);
    this.smoothScroll.stop();
    if (keyboard) {
      // `inert` est retiré au rendu suivant : le focus attend une image.
      requestAnimationFrame(() => this.closeButton().nativeElement.focus({ preventScroll: true }));
    } else {
      this.opener?.blur();
    }
  }

  close(): void {
    if (!this.isOpen()) {
      return;
    }
    this.isOpen.set(false);
    if (!this.overlay.anyOpen()) {
      this.smoothScroll.start();
    }
    if (this.byKeyboard) {
      this.opener?.focus({ preventScroll: true });
    }
  }

  protected previous(): void {
    this.show(this.index() - 1);
  }

  protected next(): void {
    this.show(this.index() + 1);
  }

  protected onBackdropClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (target === this.host || target === this.stage().nativeElement) {
      this.close();
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (!this.isOpen()) {
      return;
    }
    switch (event.key) {
      case 'Escape':
        event.stopPropagation();
        this.close();
        break;
      case 'ArrowRight':
        this.next();
        break;
      case 'ArrowLeft':
        this.previous();
        break;
      case 'Tab':
        this.keepFocusInside(event);
        break;
    }
  }

  protected onTouchStart(event: TouchEvent): void {
    this.touchX = event.touches[0]?.clientX ?? null;
  }

  protected onTouchEnd(event: TouchEvent): void {
    const end = event.changedTouches[0]?.clientX;
    if (this.touchX !== null && end !== undefined) {
      const dx = end - this.touchX;
      if (Math.abs(dx) > SWIPE_DISTANCE) {
        this.show(this.index() + (dx < 0 ? 1 : -1));
      }
    }
    this.touchX = null;
  }

  private show(index: number): void {
    const count = this.items().length;
    if (!count) {
      return;
    }
    const next = (index + count) % count;
    this.index.set(next);
    this.stage().nativeElement.scrollTop = 0;
    this.visible.set(false);
    clearTimeout(this.fadeTimer);
    const reveal = () => {
      this.shown.set(this.items()[next]);
      this.visible.set(true);
    };
    if (this.motion.reducedMotion) {
      reveal();
    } else {
      this.fadeTimer = setTimeout(reveal, FADE_MS);
    }
  }

  /** Tab et Maj+Tab bouclent sur les boutons de la fenêtre. */
  private keepFocusInside(event: KeyboardEvent): void {
    const focusable = Array.from(this.host.querySelectorAll<HTMLElement>('button'));
    if (!focusable.length) {
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !this.host.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !this.host.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  }
}
