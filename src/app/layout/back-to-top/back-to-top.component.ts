import { Component, DestroyRef, ElementRef, inject, signal } from '@angular/core';
import { ScrollEventsService } from '../../core/scroll/scroll-events.service';
import { SmoothScrollService } from '../../core/scroll/smooth-scroll.service';

/** Écart gardé au-dessus de la dernière ligne du pied de page (valeur du template). */
const FOOTER_GAP = 14;

/**
 * Bouton « remonter » : visible après 90 % de la hauteur de l'écran. Tout en bas de la page, il
 * remonte juste au-dessus de la dernière ligne du pied de page pour ne pas la couvrir (`--lift`).
 */
@Component({
  selector: 'button[ry-back-to-top]',
  templateUrl: './back-to-top.component.html',
  styleUrl: './back-to-top.component.css',
  host: {
    type: 'button',
    class: 'to-top',
    '[attr.aria-label]': 'label',
    '[class.show]': 'visible()',
    '[style.--lift]': "lift() + 'px'",
    '(click)': 'smoothScroll.scrollToTop()',
  },
})
export class BackToTopComponent {
  protected readonly label = $localize`:@@layout.backToTop:Remonter en haut de la page`;
  protected readonly visible = signal(false);
  protected readonly lift = signal(0);
  protected readonly smoothScroll = inject(SmoothScrollService);
  private readonly button: HTMLElement = inject(ElementRef).nativeElement;

  constructor() {
    inject(ScrollEventsService).listen(() => this.sync(), inject(DestroyRef));
  }

  private sync(): void {
    this.visible.set(window.scrollY > window.innerHeight * 0.9);
    const footerRow = document.querySelector('.footer__bottom');
    if (!footerRow) {
      return;
    }
    // Position normale du bouton (sans décalage), comparée à la dernière ligne du pied de page.
    const row = footerRow.getBoundingClientRect();
    const base = window.innerHeight - (parseFloat(getComputedStyle(this.button).bottom) || 70);
    const overlaps = row.top < base && row.bottom > base - this.button.offsetHeight - FOOTER_GAP;
    this.lift.set(overlaps ? Math.round(base - row.top + FOOTER_GAP) : 0);
  }
}
