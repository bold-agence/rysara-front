import { Component, computed, inject, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HotelInfoStore } from '../../core/data/settings/hotel-info.store';
import { CURRENT_LANG } from '../../core/i18n/current-lang';
import { FeatureBannerComponent } from '../../shared/components/feature-banner/feature-banner.component';
import { HeroComponent } from '../../shared/components/hero/hero.component';
import {
  LightboxComponent,
  LightboxItem,
} from '../../shared/components/lightbox/lightbox.component';
import { SubnavComponent, SubnavItem } from '../../shared/components/subnav/subnav.component';
import { DragScrollDirective } from '../../shared/directives/drag-scroll.directive';
import { ParallaxDirective } from '../../shared/directives/parallax.directive';
import { RevealDirective } from '../../shared/directives/reveal.directive';
import { PageLink } from '../../shared/models/page-link.model';
import { RoutePathPipe } from '../../shared/pipes/route-path.pipe';

/**
 * Restaurant & Bar : présentation et horaires, sous-navigation, petit-déjeuner, restaurant, terrasse
 * et bar, photos à faire glisser, menu (pages agrandissables et PDF), bandeau « Réservez votre table ».
 */
@Component({
  selector: 'ry-restaurant',
  imports: [
    RouterLink,
    RoutePathPipe,
    RevealDirective,
    DragScrollDirective,
    ParallaxDirective,
    HeroComponent,
    SubnavComponent,
    LightboxComponent,
    FeatureBannerComponent,
  ],
  templateUrl: './restaurant.component.html',
  styleUrl: './restaurant.component.css',
})
export class RestaurantComponent {
  /** Téléphone et WhatsApp de l'API ; sans eux, ni bouton d'appel ni numéro dans le texte. */
  protected readonly hotel = inject(HotelInfoStore).info;
  /**
   * Langue du menu PDF : il n'existe qu'en français. Sur le site anglais, le lien le signale
   * (« (in French) » et hreflang), en attendant une version anglaise fournie par l'hôtel.
   */
  protected readonly menuPdfLang = inject(CURRENT_LANG) === 'fr' ? null : 'fr';

  protected readonly hero = {
    kicker: $localize`:@@restaurant.hero.kicker:L'excellence au cœur de la ville`,
    heading: $localize`:@@restaurant.hero.title:Restaurant & Bar`,
    subtitle: $localize`:@@restaurant.hero.subtitle:Ouvert tous les jours, de 7 h à 22 h 30.`,
  };

  protected readonly sections: readonly SubnavItem[] = [
    { id: 'petit-dejeuner', label: $localize`:@@restaurant.nav.breakfast:Petit-déjeuner` },
    { id: 'restaurant', label: $localize`:@@restaurant.nav.restaurant:Le Restaurant` },
    { id: 'terrasse', label: $localize`:@@restaurant.nav.terrace:La Terrasse` },
    { id: 'bar', label: $localize`:@@restaurant.nav.bar:Le Bar Lounge` },
    { id: 'carte', label: $localize`:@@restaurant.nav.menu:Notre menu` },
  ];

  /** Pages du menu, agrandies et lues en défilant. */
  protected readonly menuPages: readonly LightboxItem[] = [
    {
      src: '/assets/p/menu-1.webp',
      alt: $localize`:@@restaurant.menu.page1Alt:Menu du Rysara, entrées`,
    },
    {
      src: '/assets/p/menu-2.webp',
      alt: $localize`:@@restaurant.menu.page2Alt:Menu du Rysara, viandes, poissons et pâtes`,
    },
    {
      src: '/assets/p/menu-3.webp',
      alt: $localize`:@@restaurant.menu.page3Alt:Menu du Rysara, snacks et desserts`,
    },
  ];
  protected readonly menuPageLabel = $localize`:@@restaurant.menu.pageLabel:Menu, page`;

  protected readonly table = {
    kicker: $localize`:@@restaurant.table.kicker:Clients de l'hôtel et visiteurs extérieurs`,
    headingLines: [
      $localize`:@@restaurant.table.titleLine1:Réservez`,
      $localize`:@@restaurant.table.titleLine2:votre table`,
    ],
  };
  /** Bouton du bandeau « Réservez votre table » : le numéro de l'hôtel, s'il est connu. */
  protected readonly tableAction = computed<PageLink | null>(() => {
    const phone = this.hotel()?.phone;
    return phone ? { label: phone.display, href: phone.href } : null;
  });

  private readonly lightbox = viewChild.required(LightboxComponent);

  /** Clic ou Entrée sur une page du menu : agrandissement (`detail === 0` : clavier). */
  protected openMenuPage(event: MouseEvent, index: number): void {
    event.preventDefault();
    this.lightbox().open(index, event.detail === 0);
  }
}
