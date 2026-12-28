import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HotelInfoStore } from '../../../core/data/settings/hotel-info.store';
import { SimpleHeroComponent } from '../../../shared/components/simple-hero/simple-hero.component';
import { RevealDirective } from '../../../shared/directives/reveal.directive';
import { RoutePathPipe } from '../../../shared/pipes/route-path.pipe';

/**
 * Mentions légales : éditeur, publication, hébergement, propriété intellectuelle, droit applicable.
 * Sommaire à gauche (ancres, défilement doux), sections qui apparaissent au défilement, liens vers les
 * deux autres pages légales. Adresse, téléphone, WhatsApp et e-mail : GET /api/settings ; sans réponse
 * de l'API, ces lignes sont absentes.
 */
@Component({
  selector: 'ry-legal-notice',
  imports: [RouterLink, RoutePathPipe, RevealDirective, SimpleHeroComponent],
  templateUrl: './legal-notice.component.html',
  styleUrl: './legal-notice.component.css',
})
export class LegalNoticeComponent {
  protected readonly hotel = inject(HotelInfoStore).info;
  protected readonly hero = {
    kicker: $localize`:@@legalNotice.hero.p:Informations légales`,
    heading: $localize`:@@legalNotice.hero.h1:Mentions légales`,
    updated: $localize`:@@legalNotice.hero.p2:Dernière mise à jour : novembre 2026`,
  };
}
