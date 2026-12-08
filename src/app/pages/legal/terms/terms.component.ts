import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SimpleHeroComponent } from '../../../shared/components/simple-hero/simple-hero.component';
import { RevealDirective } from '../../../shared/directives/reveal.directive';
import { RoutePathPipe } from '../../../shared/pipes/route-path.pipe';

/**
 * Conditions générales de réservation.
 * Sommaire à gauche (ancres, défilement doux), sections qui apparaissent au défilement, liens vers les
 * deux autres pages légales.
 */
@Component({
  selector: 'ry-terms',
  imports: [RouterLink, RoutePathPipe, RevealDirective, SimpleHeroComponent],
  templateUrl: './terms.component.html',
  styleUrl: './terms.component.css',
})
export class TermsComponent {
  protected readonly hero = {
    kicker: $localize`:@@terms.hero.p:Informations légales`,
    heading: $localize`:@@terms.hero.h1:Conditions générales de réservation`,
    updated: $localize`:@@terms.hero.p2:Dernière mise à jour : novembre 2026`,
  };
}
