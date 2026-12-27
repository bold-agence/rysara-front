import { Component, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ParallaxDirective } from '../../directives/parallax.directive';
import { PageLink } from '../../models/page-link.model';
import { RoutePathPipe } from '../../pipes/route-path.pipe';

/**
 * Bandeau plein écran sur une photo en parallaxe (`.feature`) : petite ligne, grand titre (une ligne
 * par élément de `headingLines`), texte facultatif et un bouton clair.
 * Variante alignée à gauche : classe `feature--left` posée par la page sur l'élément.
 */
@Component({
  selector: 'section[ry-feature-banner]',
  imports: [NgTemplateOutlet, RouterLink, RoutePathPipe, ParallaxDirective],
  templateUrl: './feature-banner.component.html',
  styleUrl: './feature-banner.component.css',
  host: { class: 'feature' },
})
export class FeatureBannerComponent {
  readonly image = input.required<string>();
  readonly kicker = input.required<string>();
  readonly headingLines = input.required<readonly string[]>();
  readonly text = input<string | null>(null);
  /** null : pas de bouton (Restaurant sans téléphone de l'API). */
  readonly action = input.required<PageLink | null>();
  /**
   * Bouton placé directement sous le titre (accueil) plutôt que dans `.feature__actions`
   * (pages Notre hôtel et Restaurant), comme dans le template.
   */
  readonly bareAction = input(false);
}
