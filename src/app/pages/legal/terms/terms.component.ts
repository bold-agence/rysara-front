import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { formatAmount } from '../../../core/data/accommodation/accommodation-display';
import { ExtraPrices } from '../../../core/data/extra/extra-prices';
import { hourText } from '../../../core/data/settings/hotel-info';
import { HotelInfoStore } from '../../../core/data/settings/hotel-info.store';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { Lang } from '../../../core/i18n/route-paths';
import { SimpleHeroComponent } from '../../../shared/components/simple-hero/simple-hero.component';
import { RevealDirective } from '../../../shared/directives/reveal.directive';
import { RoutePathPipe } from '../../../shared/pipes/route-path.pipe';

/** Lignes « 6. Services » qui citent un montant de l'API (sans lui, la phrase s'en passe). */
export function servicePriceLines(prices: ExtraPrices, lang: Lang): string[] {
  const amount = (value: number) => `${formatAmount(value, lang)} FCFA`;
  return [
    prices.transfer === null
      ? $localize`:@@terms.s6.liNoPrice:Navette aéroport (AIBD) : sur réservation, tarif communiqué sur demande.`
      : $localize`:@@terms.s6.li:Navette aéroport (AIBD) : ${amount(prices.transfer)}:amount: par trajet (aller simple) et par chambre, sur réservation.`,
    prices.driver === null
      ? $localize`:@@terms.s6.li2NoPrice:Voiture avec chauffeur dans Dakar : tarif à la journée communiqué sur demande.`
      : $localize`:@@terms.s6.li2:Voiture avec chauffeur dans Dakar : ${amount(prices.driver)}:amount: par jour.`,
    prices.extraBed === null
      ? $localize`:@@terms.s6.li3NoPrice:Lit supplémentaire : tarif à la nuit communiqué sur demande.`
      : $localize`:@@terms.s6.li3:Lit supplémentaire : ${amount(prices.extraBed)}:amount: par nuit.`,
  ];
}

/**
 * Conditions générales de réservation.
 * Sommaire à gauche (ancres, défilement doux), sections qui apparaissent au défilement, liens vers les
 * deux autres pages légales. Montants des services : GET /api/extras (resolver) ; coordonnées et
 * horaires : GET /api/settings. Sans réponse de l'API, les phrases s'en passent.
 */
@Component({
  selector: 'ry-terms',
  imports: [RouterLink, RoutePathPipe, RevealDirective, SimpleHeroComponent],
  templateUrl: './terms.component.html',
  styleUrl: './terms.component.css',
})
export class TermsComponent {
  private readonly lang = inject(CURRENT_LANG);
  private readonly prices = toSignal(
    inject(ActivatedRoute).data.pipe(map((data) => data['prices'] as ExtraPrices)),
    { requireSync: true },
  );
  protected readonly hotel = inject(HotelInfoStore).info;

  protected readonly hero = {
    kicker: $localize`:@@terms.hero.p:Informations légales`,
    heading: $localize`:@@terms.hero.h1:Conditions générales de réservation`,
    updated: $localize`:@@terms.hero.p2:Dernière mise à jour : novembre 2026`,
  };

  protected readonly serviceLines = computed(() => servicePriceLines(this.prices(), this.lang));

  /** « 15h00 », « 12h00 » (« 3:00 pm », « 12:00 pm »), forme du template ; null sans l'API. */
  protected readonly hours = computed(() => {
    const hotel = this.hotel();
    return hotel
      ? {
          checkIn: hourText(hotel.checkInTime, this.lang, 'full'),
          checkOut: hourText(hotel.checkOutTime, this.lang, 'full'),
        }
      : null;
  });
}
