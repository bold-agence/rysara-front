import { Component, DestroyRef, afterNextRender, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { LinkNavigationService } from './core/navigation/link-navigation.service';
import { OverlayService } from './core/navigation/overlay.service';
import { PageTransitionService } from './core/navigation/page-transition.service';
import { SeoService } from './core/seo/seo.service';
import { BackToTopComponent } from './layout/back-to-top/back-to-top.component';
import { BookingPanelComponent } from './layout/booking-panel/booking-panel.component';
import { CustomCursorComponent } from './layout/custom-cursor/custom-cursor.component';
import { FooterComponent } from './layout/footer/footer.component';
import { HeaderComponent } from './layout/header/header.component';
import { LoaderComponent } from './layout/loader/loader.component';
import { MenuComponent } from './layout/menu/menu.component';
import { ReserveBarComponent } from './layout/reserve-bar/reserve-bar.component';
import { RoutePathPipe } from './shared/pipes/route-path.pipe';

/**
 * Coquille commune à toutes les pages, dans l'ordre du template : écran de chargement, en-tête, menu,
 * panneau « Réserver », contenu de la page, pied de page, barre « Réserver », bouton remonter, curseur.
 * Tant que le menu ou le panneau est ouvert, le reste de la page est inerte (focus gardé dedans).
 */
@Component({
  selector: 'ry-root',
  imports: [
    RouterOutlet,
    RouterLink,
    RoutePathPipe,
    LoaderComponent,
    HeaderComponent,
    MenuComponent,
    BookingPanelComponent,
    FooterComponent,
    ReserveBarComponent,
    BackToTopComponent,
    CustomCursorComponent,
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
  host: {
    '(document:keydown.escape)': 'overlay.closeAll()',
  },
})
export class AppComponent {
  protected readonly overlay = inject(OverlayService);

  constructor() {
    const pageTransition = inject(PageTransitionService);
    const linkNavigation = inject(LinkNavigationService);
    const destroyRef = inject(DestroyRef);
    pageTransition.initBodyClasses();
    // Balises de référencement de chaque page, écrites aussi pendant le rendu serveur.
    inject(SeoService).watchRouter();
    afterNextRender(() => {
      pageTransition.start();
      linkNavigation.listen(destroyRef);
    });
  }
}
