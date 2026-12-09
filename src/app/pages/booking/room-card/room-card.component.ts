import { Component, input } from '@angular/core';
import { CardPrice } from '../booking-texts';

/** Ce qu'affiche une carte de la liste (textes déjà mis en forme par l'étape Séjour). */
export interface RoomCardView {
  readonly slug: string;
  readonly image: string | null;
  readonly category: string;
  readonly name: string;
  /** « 20 m² · 1 lit King size · Vue sur le jardin » et « Jusqu'à 2 adultes ». */
  readonly info: readonly [string, string];
  /** « Plus que 2 chambres à ces dates », ou null. */
  readonly left: string | null;
  readonly price: CardPrice;
  /** « 7 nuits minimum » (studio réservé pour moins d'une semaine), ou null. */
  readonly minimum: string | null;
}

/**
 * Carte d'un hébergement dans la liste (`button.rroom`, rôle radio) : photo, catégorie, nom,
 * surface et capacité, prix du séjour (montant de l'API) ou prix « dès » sans dates.
 * Le choix (clic, flèches) est géré par la liste, qui porte aussi le tabindex.
 */
@Component({
  selector: 'button[ry-room-card]',
  templateUrl: './room-card.component.html',
  styleUrl: './room-card.component.css',
  host: {
    type: 'button',
    class: 'rroom',
    role: 'radio',
    '[attr.aria-checked]': 'checked()',
    '[attr.data-slug]': 'card().slug',
    '[style.--i]': 'index()',
  },
})
export class RoomCardComponent {
  readonly card = input.required<RoomCardView>();
  readonly checked = input(false);
  /** Position dans la page (décalage de l'animation d'entrée). */
  readonly index = input(0);
  /** Les premières photos de la liste sont chargées tout de suite, les autres à l'approche. */
  readonly eager = input(false);
}
