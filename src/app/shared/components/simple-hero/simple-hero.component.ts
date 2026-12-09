import { Component, input } from '@angular/core';

/**
 * Bannière noire courte (`.res-hero`, `#hero`) : petite ligne, titre, et date de mise à jour pour les
 * pages légales. Pages légales, confirmation, Réservation (étapes sous le titre), 404 et 503.
 */
@Component({
  selector: 'section[ry-simple-hero]',
  templateUrl: './simple-hero.component.html',
  styleUrl: './simple-hero.component.css',
  host: { class: 'res-hero', id: 'hero' },
})
export class SimpleHeroComponent {
  readonly kicker = input.required<string>();
  readonly heading = input.required<string>();
  /** « Dernière mise à jour : … » (pages légales). */
  readonly updated = input<string | null>(null);
}
