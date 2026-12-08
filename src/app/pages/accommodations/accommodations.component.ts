import { NgOptimizedImage } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import {
  NARROW_SPACE,
  byCategory,
  categoryLabel,
  formatAmount,
  guestsText,
  photoAlt,
  startingPrice,
  surfaceText,
  teaser,
  CATEGORY_SECTION_IDS,
} from '../../core/data/accommodation/accommodation-display';
import { CATEGORY_FEATURES } from '../../core/data/accommodation/accommodation-texts';
import { Accommodation, StayPackages } from '../../core/data/accommodation/accommodation.model';
import { CURRENT_LANG } from '../../core/i18n/current-lang';
import { ContactCtaComponent } from '../../shared/components/contact-cta/contact-cta.component';
import { HeroComponent } from '../../shared/components/hero/hero.component';
import { SubnavComponent, SubnavItem } from '../../shared/components/subnav/subnav.component';
import { RevealDirective } from '../../shared/directives/reveal.directive';
import { PageLink } from '../../shared/models/page-link.model';
import { RoutePathPipe } from '../../shared/pipes/route-path.pipe';

interface CardBase {
  readonly slug: string;
  readonly name: string;
  readonly image: string | null;
  readonly alt: string;
  readonly teaser: string;
}

interface RoomCard extends CardBase {
  /** « Vue sur le jardin · 20 m² ». */
  readonly label: string;
  readonly facts: readonly string[];
  /** « 132 500 FCFA » et « / nuit », ou null sans prix. */
  readonly price: string | null;
}

interface StudioCard extends CardBase {
  /** « 58 m² · 2 chambres · 2 adultes, 1 enfant ». */
  readonly details: string;
  /** Les 4 forfaits (1, 2, 3 semaines, 1 mois), ou null. */
  readonly rates: readonly string[] | null;
}

const PACKAGE_KEYS: readonly (keyof StayPackages)[] = [
  'oneWeek',
  'twoWeeks',
  'threeWeeks',
  'oneMonth',
];

/**
 * Nos hébergements : bannière, manifeste, sous-navigation, cartes des chambres et des studios (grille
 * des forfaits), services inclus, bloc contact.
 * Les hébergements viennent de l'API (hébergements en ligne seulement) : une catégorie vide disparaît
 * avec son lien de sous-navigation, comme dans le template.
 */
@Component({
  selector: 'ry-accommodations',
  imports: [
    NgOptimizedImage,
    RouterLink,
    RoutePathPipe,
    RevealDirective,
    HeroComponent,
    SubnavComponent,
    ContactCtaComponent,
  ],
  templateUrl: './accommodations.component.html',
  styleUrl: './accommodations.component.css',
})
export class AccommodationsComponent {
  private readonly lang = inject(CURRENT_LANG);
  protected readonly ids = CATEGORY_SECTION_IDS;

  private readonly accommodations = toSignal(
    inject(ActivatedRoute).data.pipe(map((data) => data['accommodations'] as Accommodation[])),
    { requireSync: true },
  );

  protected readonly rooms = computed(() =>
    byCategory(this.accommodations(), 'ROOM').map((room) => this.roomCard(room)),
  );
  protected readonly studios = computed(() =>
    byCategory(this.accommodations(), 'STUDIO').map((studio) => this.studioCard(studio)),
  );

  protected readonly sections = computed((): SubnavItem[] => [
    ...(this.rooms().length ? [{ id: this.ids.ROOM, label: this.labels.rooms }] : []),
    ...(this.studios().length ? [{ id: this.ids.STUDIO, label: this.labels.apartments }] : []),
  ]);

  protected readonly hero = {
    kicker: $localize`:@@accommodations.hero.kicker:Chambres, suites & appartements`,
    heading: $localize`:@@accommodations.hero.title:Nos hébergements`,
    subtitle: $localize`:@@accommodations.hero.subtitle:À la nuit, à la semaine ou au mois.`,
  };

  protected readonly labels = {
    rooms: categoryLabel('ROOM'),
    apartments: categoryLabel('STUDIO'),
    night: $localize`:@@accommodations.card.perNight:/ nuit`,
  };

  protected readonly contact = {
    imageAlt: $localize`:@@accommodations.contact.imageAlt:Une hôtesse du Rysara à l'accueil`,
    kicker: $localize`:@@accommodations.contact.kicker:Besoin d'aide pour choisir ?`,
    heading: $localize`:@@accommodations.contact.title:Notre équipe vous conseille`,
    text: $localize`:@@accommodations.contact.text:Une chambre pour quelques nuits ou un studio pour plusieurs semaines ? Appelez-nous ou écrivez-nous sur WhatsApp : nous vous aidons à trouver l'hébergement qui vous convient.`,
    action: { label: $localize`:@@common.book:Réserver`, route: 'booking' } satisfies PageLink,
  };

  private base(accommodation: Accommodation): CardBase {
    const name = accommodation.name[this.lang];
    const cover = accommodation.cover;
    return {
      slug: accommodation.slug,
      name,
      image: cover?.path ?? null,
      alt: cover ? photoAlt(cover, this.lang, name) : name,
      teaser: teaser(accommodation, this.lang),
    };
  }

  private roomCard(room: Accommodation): RoomCard {
    const features = CATEGORY_FEATURES.ROOM;
    const price = startingPrice(room);
    return {
      ...this.base(room),
      label: `${room.view[this.lang]} · ${surfaceText(room)}`,
      facts: [
        features.bedding?.[this.lang] ?? room.bed[this.lang],
        guestsText(room, 'card'),
        ...(features.cardFeature ? [features.cardFeature[this.lang]] : []),
      ],
      price: price ? formatAmount(price.amount, this.lang) + NARROW_SPACE + 'FCFA' : null,
    };
  }

  private studioCard(studio: Accommodation): StudioCard {
    const packages = studio.packages;
    return {
      ...this.base(studio),
      details: [surfaceText(studio), studio.bed[this.lang], guestsText(studio, 'comma')].join(
        ' · ',
      ),
      rates: packages
        ? PACKAGE_KEYS.map((key) => formatAmount(packages[key], this.lang) + NARROW_SPACE)
        : null,
    };
  }
}
