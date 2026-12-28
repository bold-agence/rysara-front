import { Component, ElementRef, PLATFORM_ID, computed, effect, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HOTEL_MAPS_URL, socialLinks } from '../../core/constants/hotel.constants';
import { HotelInfoStore } from '../../core/data/settings/hotel-info.store';
import { LocalizedRouteService } from '../../core/i18n/localized-route.service';
import { RouteKey } from '../../core/i18n/route-paths';
import { OverlayService } from '../../core/navigation/overlay.service';
import { RoutePathPipe } from '../../shared/pipes/route-path.pipe';

/** Lien du menu principal. */
interface MenuItem {
  readonly key: RouteKey;
  readonly fragment?: string;
  readonly label: string;
}

/**
 * Menu plein écran : 5 liens qui apparaissent l'un après l'autre, Contact, Emplacement, langues
 * (sur téléphone) et réseaux. Inerte et masqué aux lecteurs d'écran tant qu'il est fermé.
 */
@Component({
  selector: 'div[ry-menu]',
  imports: [RouterLink, RoutePathPipe],
  templateUrl: './menu.component.html',
  styleUrl: './menu.component.css',
  host: {
    class: 'menu',
    id: 'menu',
    'data-lenis-prevent': '',
    '[attr.aria-hidden]': '!overlay.menuOpen()',
    '[inert]': '!overlay.menuOpen()',
  },
})
export class MenuComponent {
  protected readonly overlay = inject(OverlayService);
  private readonly localizedRoute = inject(LocalizedRouteService);
  protected readonly languageLinks = this.localizedRoute.languageLinks;
  protected readonly mapsUrl = HOTEL_MAPS_URL;
  /** WhatsApp seulement si l'API donne son numéro. */
  private readonly hotel = inject(HotelInfoStore).info;
  protected readonly socialLinks = computed(() => socialLinks(this.hotel()));

  protected readonly items: readonly MenuItem[] = [
    { key: 'ourHotel', label: $localize`:@@layout.menu.ourHotel:Notre hôtel` },
    { key: 'accommodations', label: $localize`:@@layout.menu.accommodations:Hébergements` },
    { key: 'restaurant', label: $localize`:@@layout.menu.restaurant:Restaurant & Bar` },
    { key: 'events', label: $localize`:@@layout.menu.meetings:Séminaires` },
    {
      key: 'events',
      fragment: 'evenements',
      label: $localize`:@@layout.menu.events:Événements`,
    },
  ];

  constructor() {
    const host: HTMLElement = inject(ElementRef).nativeElement;
    const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
    // À l'ouverture, le menu repart de son haut (petits écrans où il défile).
    effect(() => {
      if (this.overlay.menuOpen() && isBrowser) {
        host.scrollTop = 0;
      }
    });
  }

  /** Lien de la page affichée (en italique, `aria-current="page"`) ; jamais pour un lien d'ancre. */
  protected isCurrent(item: MenuItem): boolean {
    return !item.fragment && this.localizedRoute.page().key === item.key;
  }

  /** Apparition des liens l'un après l'autre (délais du template). */
  protected transitionDelay(index: number): string {
    return `${(0.3 + index * 0.06).toFixed(2)}s, 0s`;
  }
}
