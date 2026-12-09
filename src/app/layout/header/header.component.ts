import {
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  afterNextRender,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { LocalizedRouteService } from '../../core/i18n/localized-route.service';
import { OverlayService } from '../../core/navigation/overlay.service';
import { BodyClassService } from '../../core/platform/body-class.service';
import { ScrollEventsService } from '../../core/scroll/scroll-events.service';
import { RoutePathPipe } from '../../shared/pipes/route-path.pipe';

/**
 * En-tête : bouton Menu, logo, langues, « Réserver ».
 * Transparent sur la bannière, il devient une bande noire fixe une fois la bannière (#hero) dépassée
 * (toujours noir sur la page Réservation) ; le logo rejoue alors son ouverture, comme à l'ouverture
 * du menu ou du panneau.
 */
@Component({
  selector: 'header[ry-header]',
  imports: [RouterLink, RoutePathPipe],
  templateUrl: './header.component.html',
  styleUrl: './header.component.css',
  host: {
    class: 'header',
    id: 'header',
    '[class.solid]': 'solid()',
  },
})
export class HeaderComponent {
  protected readonly overlay = inject(OverlayService);
  protected readonly languageLinks = inject(LocalizedRouteService).languageLinks;
  protected readonly openLabel = $localize`:@@layout.header.openMenu:Ouvrir le menu`;
  protected readonly closeLabel = $localize`:@@layout.header.closeMenu:Fermer`;
  protected readonly solid = signal(false);

  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly logo = viewChild.required<ElementRef<HTMLImageElement>>('logo');
  private readonly bodyClass = inject(BodyClassService);

  constructor() {
    const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
    const scrollEvents = inject(ScrollEventsService);
    const destroyRef = inject(DestroyRef);
    // Après le premier rendu : le logo existe (page Réservation, noire dès le chargement).
    afterNextRender(() => scrollEvents.listen(() => this.update(), destroyRef));
    // Ouverture du menu ou du panneau : le logo rejoue son ouverture.
    effect(() => {
      if (this.overlay.anyOpen() && isBrowser) {
        this.replayLogo();
      }
    });
  }

  /** En-tête noir dès que la bannière de la page est dépassée. */
  private update(): void {
    const hero = document.getElementById('hero');
    const limit = this.bodyClass.has('page-resa')
      ? -1
      : hero
        ? hero.offsetHeight - this.host.offsetHeight
        : 0;
    const solid = window.scrollY > limit;
    if (solid === this.solid()) {
      return;
    }
    this.solid.set(solid);
    const logo = this.logo().nativeElement;
    if (solid) {
      logo.classList.remove('is-static');
      this.replayLogo();
    } else {
      logo.classList.remove('is-open');
      logo.classList.add('is-static');
    }
  }

  /** Relance l'animation d'ouverture du logo (classes posées à la main, comme dans le template). */
  private replayLogo(): void {
    const logo = this.logo().nativeElement;
    logo.classList.remove('is-open');
    void logo.offsetWidth;
    logo.classList.add('is-open');
  }
}
