import { DestroyRef, Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { SmoothScrollService } from '../scroll/smooth-scroll.service';
import { OverlayService } from './overlay.service';
import { PageTransitionService } from './page-transition.service';

/**
 * Clics sur les liens qui ne passent pas par le routeur (règles du template) :
 * - `href="#section"` : défilement doux vers la section (avec <base href>, le navigateur irait sinon
 *   vers l'accueil) ; le lien d'évitement donne en plus le focus au contenu ;
 * - lien vers l'autre langue (autre application) : rideau, puis chargement complet ;
 * - laissés au navigateur : nouvel onglet, tel:, mailto:, adresses http(s), Ctrl / Cmd / Maj.
 * Les liens `routerLink` sont gérés par le routeur (il annule l'événement, ignoré ici).
 */
@Injectable({ providedIn: 'root' })
export class LinkNavigationService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly overlay = inject(OverlayService);
  private readonly smoothScroll = inject(SmoothScrollService);
  private readonly pageTransition = inject(PageTransitionService);

  listen(destroyRef: DestroyRef): void {
    if (!this.isBrowser) {
      return;
    }
    const onClick = (event: MouseEvent) => this.onClick(event);
    document.addEventListener('click', onClick);
    destroyRef.onDestroy(() => document.removeEventListener('click', onClick));
  }

  private onClick(event: MouseEvent): void {
    if (event.defaultPrevented || event.button !== 0) {
      return;
    }
    const link = (event.target as Element | null)?.closest?.('a[href]');
    if (!(link instanceof HTMLAnchorElement) || link.hasAttribute('data-lb')) {
      return;
    }
    const href = link.getAttribute('href') ?? '';
    if (href === '#') {
      event.preventDefault();
      return;
    }
    if (link.target === '_blank' || /^(tel:|mailto:|https?:)/.test(href)) {
      return;
    }
    if (href.startsWith('#')) {
      event.preventDefault();
      this.goToAnchor(href.slice(1), link.hasAttribute('data-skip-link'));
      return;
    }
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin) {
      return;
    }
    if (url.pathname === location.pathname && url.search === location.search && url.hash) {
      event.preventDefault();
      this.goToAnchor(url.hash.slice(1), false);
      return;
    }
    event.preventDefault();
    this.pageTransition.leaveTo(url.href);
  }

  private goToAnchor(id: string, focusTarget: boolean): void {
    this.overlay.closeAll(!focusTarget);
    this.smoothScroll.scrollToAnchor(id);
    if (focusTarget) {
      document.getElementById(id)?.focus({ preventScroll: true });
    }
  }
}
