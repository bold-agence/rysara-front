import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SimpleHeroComponent } from '../../../shared/components/simple-hero/simple-hero.component';
import { RevealDirective } from '../../../shared/directives/reveal.directive';
import { RoutePathPipe } from '../../../shared/pipes/route-path.pipe';

/**
 * Politique de confidentialité : données collectées, usages, durées, droits.
 * Sommaire à gauche (ancres, défilement doux), sections qui apparaissent au défilement, liens vers les
 * deux autres pages légales.
 */
@Component({
  selector: 'ry-privacy-policy',
  imports: [RouterLink, RoutePathPipe, RevealDirective, SimpleHeroComponent],
  templateUrl: './privacy-policy.component.html',
  styleUrl: './privacy-policy.component.css',
})
export class PrivacyPolicyComponent {
  protected readonly hero = {
    kicker: $localize`:@@privacy.hero.p:Informations légales`,
    heading: $localize`:@@privacy.hero.h1:Politique de confidentialité`,
    updated: $localize`:@@privacy.hero.p2:Dernière mise à jour : novembre 2026`,
  };
}
