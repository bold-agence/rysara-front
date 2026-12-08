import { Component, effect, inject, input, signal } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PageTransitionService } from '../../../core/navigation/page-transition.service';
import { MotionPreferencesService } from '../../../core/platform/motion-preferences.service';
import { siteName } from '../../../core/seo/site-texts';
import { PageLink } from '../../models/page-link.model';
import { RoutePathPipe } from '../../pipes/route-path.pipe';

/** Délai entre le lever du rideau et l'ouverture du logo de l'accueil (valeur du template). */
const HOME_LOGO_DELAY_MS = 450;

/**
 * Bannière plein écran en haut d'une page (`#hero`), en deux variantes :
 * - `home` : logo qui s'ouvre au lever du rideau, accroche et liens rapides ;
 * - `page` : titre de la page dont les lignes montent au lever du rideau.
 * La photo se resserre (`.ready` sur <body>), l'accroche et le texte apparaissent l'un après l'autre.
 * Photo prioritaire (NgOptimizedImage `priority`) : préchargée dans le <head> du rendu serveur, avec
 * `fetchpriority="high"` ; c'est en général la plus grande image affichée au chargement (LCP).
 */
@Component({
  selector: 'section[ry-hero]',
  imports: [NgOptimizedImage, RouterLink, RoutePathPipe],
  templateUrl: './hero.component.html',
  styleUrl: './hero.component.css',
  host: {
    class: 'hero',
    id: 'hero',
    '[class.hero--page]': "variant() === 'page'",
    '[class.hero--with-bar]': 'withBar()',
  },
})
export class HeroComponent {
  readonly variant = input<'home' | 'page'>('page');
  readonly image = input.required<string>();
  /** Cadrage de la photo (`center 35%`), si celui par défaut ne convient pas. */
  readonly imagePosition = input<string | null>(null);
  readonly kicker = input.required<string>();
  /** Titre de la page (variante `page`). */
  readonly heading = input('');
  readonly subtitle = input.required<string>();
  /** Liens rapides (variante `home`) et nom de leur zone pour les lecteurs d'écran. */
  readonly links = input<readonly PageLink[]>([]);
  readonly linksLabel = input('');
  /** Barre de réservation juste en dessous (accueil) : l'indicateur de défilement est masqué. */
  readonly withBar = input(false);

  protected readonly siteName = siteName();
  protected readonly logoOpen = signal(false);

  constructor() {
    const transition = inject(PageTransitionService);
    const motion = inject(MotionPreferencesService);
    effect((onCleanup) => {
      if (this.variant() !== 'home' || !transition.loaderDone()) {
        return;
      }
      const timer = setTimeout(
        () => this.logoOpen.set(true),
        motion.reducedMotion ? 0 : HOME_LOGO_DELAY_MS,
      );
      onCleanup(() => clearTimeout(timer));
    });
  }
}
