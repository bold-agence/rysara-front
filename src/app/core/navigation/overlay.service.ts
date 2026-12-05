import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { BodyClassService } from '../platform/body-class.service';
import { SmoothScrollService } from '../scroll/smooth-scroll.service';

/** Délai avant le focus dans le menu : le temps que le menu ne soit plus inerte (rendu suivant). */
const MENU_FOCUS_DELAY = 60;
/** Délai avant de placer le focus sur « Arrivée » à l'ouverture du panneau (valeur du template). */
const BOOKING_FOCUS_DELAY = 800;

/**
 * Menu plein écran et panneau « Réserver » : jamais ouverts ensemble (règle du template).
 * - Classes `menu-open` / `book-open` sur <body>, défilement doux en pause pendant l'ouverture.
 * - Focus : le menu donne le focus à son premier lien, le panneau au bouton « Arrivée » ;
 *   à la fermeture, le focus revient à l'élément qui avait ouvert (sauf changement de page).
 * Le reste de la page est rendu inerte par AppComponent tant qu'un des deux est ouvert.
 */
@Injectable({ providedIn: 'root' })
export class OverlayService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly bodyClass = inject(BodyClassService);
  private readonly smoothScroll = inject(SmoothScrollService);

  private readonly menuOpenState = signal(false);
  private readonly bookingOpenState = signal(false);
  readonly menuOpen = this.menuOpenState.asReadonly();
  readonly bookingOpen = this.bookingOpenState.asReadonly();
  readonly anyOpen = computed(() => this.menuOpenState() || this.bookingOpenState());

  /** Élément qui avait le focus à l'ouverture, pour le lui rendre à la fermeture. */
  private opener: HTMLElement | null = null;
  private bookingFocusTimer: ReturnType<typeof setTimeout> | undefined;

  /** Bouton « Menu » : ferme ce qui est ouvert, sinon ouvre le menu. */
  toggleFromMenuButton(): void {
    if (this.anyOpen()) {
      this.closeAll();
    } else {
      this.openMenu();
    }
  }

  /** Boutons « Réserver » : ouvre ou ferme le panneau. */
  toggleBooking(): void {
    if (this.bookingOpenState()) {
      this.closeBooking();
    } else {
      this.openBooking();
    }
  }

  openMenu(): void {
    this.rememberOpener();
    this.closeBooking(true);
    this.menuOpenState.set(true);
    this.bodyClass.toggle('menu-open', true);
    this.smoothScroll.stop();
    this.focusLater('#menuNav a', MENU_FOCUS_DELAY);
  }

  openBooking(): void {
    this.rememberOpener();
    this.closeMenu(true);
    this.bookingOpenState.set(true);
    this.bodyClass.toggle('book-open', true);
    this.smoothScroll.stop();
    this.focusLater('#bkInBtn', BOOKING_FOCUS_DELAY);
  }

  /** `keepState` : un autre panneau s'ouvre aussitôt (pas de reprise du défilement ni du focus). */
  closeMenu(keepState = false): void {
    if (!this.menuOpenState()) {
      return;
    }
    this.menuOpenState.set(false);
    this.bodyClass.toggle('menu-open', false);
    if (!keepState) {
      this.afterClose(true);
    }
  }

  closeBooking(keepState = false): void {
    if (!this.bookingOpenState()) {
      return;
    }
    clearTimeout(this.bookingFocusTimer);
    this.bookingOpenState.set(false);
    this.bodyClass.toggle('book-open', false);
    if (!keepState) {
      this.afterClose(true);
    }
  }

  /** Ferme tout. `restoreFocus` vaut `false` quand la page change (le focus ira sur le contenu). */
  closeAll(restoreFocus = true): void {
    const wasOpen = this.anyOpen();
    this.closeMenu(true);
    this.closeBooking(true);
    if (wasOpen) {
      this.afterClose(restoreFocus);
    }
  }

  private afterClose(restoreFocus: boolean): void {
    // Pendant le chargement, le défilement reste en pause : il reprendra à la fin du chargement.
    if (!this.bodyClass.has('loading')) {
      this.smoothScroll.start();
    }
    const opener = this.opener;
    this.opener = null;
    if (restoreFocus && opener?.isConnected) {
      opener.focus({ preventScroll: true });
    }
  }

  private rememberOpener(): void {
    if (!this.isBrowser || this.anyOpen()) {
      return;
    }
    const active = document.activeElement;
    this.opener = active instanceof HTMLElement && active !== document.body ? active : null;
  }

  private focusLater(selector: string, delay: number): void {
    if (!this.isBrowser) {
      return;
    }
    clearTimeout(this.bookingFocusTimer);
    this.bookingFocusTimer = setTimeout(() => {
      document.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
    }, delay);
  }
}
