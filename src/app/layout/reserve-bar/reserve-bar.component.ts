import { Component } from '@angular/core';

/**
 * Barre « Réserver » fixée en bas de l'écran (masquée sur la page Réservation par rysara.css).
 * Le lien est posé par AppComponent (`routerLink` sur l'élément hôte).
 */
@Component({
  selector: 'a[ry-reserve-bar]',
  templateUrl: './reserve-bar.component.html',
  styleUrl: './reserve-bar.component.css',
  host: { class: 'reserve-bar label' },
})
export class ReserveBarComponent {}
