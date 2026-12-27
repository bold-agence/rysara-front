import { NgOptimizedImage } from '@angular/common';
import { Component, computed, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import {
  CATEGORY_SECTION_IDS,
  NARROW_SPACE,
  amenityParts,
  categoryLabel,
  factsOf,
  formatAmount,
  galleryPhotos,
  gallerySpan,
  guestsText,
  heroPhoto,
  photoAlt,
  shortView,
  startingPrice,
  surfaceText,
} from '../../core/data/accommodation/accommodation-display';
import { AccommodationCatalogService } from '../../core/data/accommodation/accommodation-catalog.service';
import { CATEGORY_FEATURES } from '../../core/data/accommodation/accommodation-texts';
import { Accommodation, StayPackages } from '../../core/data/accommodation/accommodation.model';
import { IconShape, parseIconShapes } from '../../core/data/icon/icon-shapes';
import { IconService } from '../../core/data/icon/icon.service';
import { HotelInfoStore } from '../../core/data/settings/hotel-info.store';
import { CURRENT_LANG } from '../../core/i18n/current-lang';
import { absolutePath } from '../../core/i18n/route-paths';
import { SeoService } from '../../core/seo/seo.service';
import { DEFAULT_SEO_IMAGE, breadcrumbJsonLd } from '../../core/seo/structured-data';
import { AccommodationCarouselComponent } from '../../shared/components/accommodation-carousel/accommodation-carousel.component';
import { HeroComponent } from '../../shared/components/hero/hero.component';
import {
  LightboxComponent,
  LightboxItem,
} from '../../shared/components/lightbox/lightbox.component';
import { RevealDirective } from '../../shared/directives/reveal.directive';
import { RoutePathPipe } from '../../shared/pipes/route-path.pipe';

/** Icône dessinée quand l'équipement n'en a pas (ou une icône inconnue), comme le template. */
const FALLBACK_ICON = 'star';

interface GalleryItem extends LightboxItem {
  readonly span: number | null;
}

interface AmenityItem {
  readonly title: string;
  readonly detail: string;
  readonly shapes: readonly IconShape[];
}

const PACKAGE_KEYS: readonly (keyof StayPackages)[] = [
  'oneWeek',
  'twoWeeks',
  'threeWeeks',
  'oneMonth',
];

/**
 * Fiche d'un hébergement (`/accommodation/:slug/`) : bannière, fil d'Ariane, description et
 * caractéristiques, carte tarif (forfaits d'un studio), galerie avec agrandissement, équipements avec
 * leur icône, carrousel « Nos autres hébergements ».
 * Slug inconnu ou hébergement masqué : vraie 404 (resolver). Les balises de référencement (titre,
 * description, canonique, hreflang, Open Graph, BreadcrumbList) dépendent de l'hébergement : la page
 * les pose elle-même.
 */
@Component({
  selector: 'ry-accommodation-detail',
  imports: [
    NgOptimizedImage,
    RouterLink,
    RoutePathPipe,
    RevealDirective,
    HeroComponent,
    LightboxComponent,
    AccommodationCarouselComponent,
  ],
  templateUrl: './accommodation-detail.component.html',
  styleUrl: './accommodation-detail.component.css',
})
export class AccommodationDetailComponent {
  protected readonly lang = inject(CURRENT_LANG);
  private readonly seo = inject(SeoService);
  /** Téléphone de l'API ; sans lui, la note s'arrête au prix estimatif. */
  protected readonly hotel = inject(HotelInfoStore).info;
  protected readonly sectionIds = CATEGORY_SECTION_IDS;

  protected readonly labels = {
    bookRoom: $localize`:@@accommodation.card.bookRoom:Réserver cette chambre`,
    bookStudio: $localize`:@@accommodation.card.bookStudio:Réserver ce studio`,
    roomPictures: $localize`:@@accommodation.gallery.roomTitle:La chambre en images`,
    studioPictures: $localize`:@@accommodation.gallery.studioTitle:Le studio en images`,
  };

  protected readonly accommodation = toSignal(
    inject(ActivatedRoute).data.pipe(map((data) => data['accommodation'] as Accommodation)),
    { requireSync: true },
  );
  protected readonly isRoom = computed(() => this.accommodation().category === 'ROOM');
  protected readonly name = computed(() => this.accommodation().name[this.lang]);

  /** Hébergements en ligne (carrousel) et catalogue des icônes : facultatifs, la fiche s'en passe. */
  private readonly online = toSignal(
    inject(AccommodationCatalogService)
      .online()
      .pipe(catchError(() => of([] as Accommodation[]))),
    { initialValue: [] as Accommodation[] },
  );
  private readonly icons = toSignal(
    inject(IconService)
      .list()
      .pipe(
        map((icons) => new Map(icons.map((icon) => [icon.code, parseIconShapes(icon.svg)]))),
        catchError(() => of(new Map<string, IconShape[] | null>())),
      ),
    { initialValue: new Map<string, IconShape[] | null>() },
  );

  protected readonly others = computed(() =>
    this.online().filter((other) => other.slug !== this.accommodation().slug),
  );

  protected readonly heroImage = computed(
    () => heroPhoto(this.accommodation())?.path ?? DEFAULT_SEO_IMAGE,
  );
  protected readonly kicker = computed(() => categoryLabel(this.accommodation().category));

  /** Prix « À partir de » : montant et unité, pour la bannière et la carte tarif. */
  private readonly price = computed(() => {
    const price = startingPrice(this.accommodation());
    return price
      ? { amount: formatAmount(price.amount, this.lang) + NARROW_SPACE + 'FCFA', unit: price.unit }
      : null;
  });
  protected readonly heroSubtitle = computed(() => {
    const price = this.price();
    if (!price) {
      return '';
    }
    return price.unit === 'night'
      ? $localize`:@@accommodation.hero.fromNight:À partir de ${price.amount}:price: / nuit`
      : $localize`:@@accommodation.hero.fromWeek:À partir de ${price.amount}:price: / semaine`;
  });
  protected readonly cardPrice = computed(() => {
    const price = this.price();
    if (!price) {
      return null;
    }
    return {
      amount: price.amount,
      unit:
        price.unit === 'night'
          ? $localize`:@@accommodation.card.perNight:/ nuit*`
          : $localize`:@@accommodation.card.perWeek:/ semaine*`,
    };
  });

  protected readonly facts = computed(() => factsOf(this.accommodation(), this.lang));

  /** Lignes de la carte tarif : surface, couchage (chambre) ou chambres (studio), invités, vue. */
  protected readonly specs = computed(() => {
    const accommodation = this.accommodation();
    const bedding = CATEGORY_FEATURES[accommodation.category].bedding;
    return [
      {
        term: $localize`:@@accommodation.specs.surface:Superficie`,
        value: surfaceText(accommodation),
      },
      bedding
        ? { term: $localize`:@@accommodation.specs.bed:Couchage`, value: bedding[this.lang] }
        : {
            term: $localize`:@@accommodation.specs.bedrooms:Chambres`,
            value: accommodation.bed[this.lang],
          },
      {
        term: $localize`:@@accommodation.specs.guests:Invités`,
        value: guestsText(accommodation, 'and'),
      },
      {
        term: $localize`:@@accommodation.specs.view:Vue`,
        value: shortView(accommodation.view[this.lang], this.lang),
      },
    ];
  });

  /** Forfaits d'un studio (montants sans unité : « Tarifs en FCFA » sous la grille). */
  protected readonly rates = computed(() => {
    const packages = this.accommodation().packages;
    return packages ? PACKAGE_KEYS.map((key) => formatAmount(packages[key], this.lang)) : null;
  });

  protected readonly gallery = computed((): GalleryItem[] => {
    const photos = galleryPhotos(this.accommodation());
    const name = this.name();
    return photos.map((photo, index) => ({
      src: photo.path,
      alt: photoAlt(
        photo,
        this.lang,
        $localize`:@@accommodation.gallery.alt:${name}:name:, photo ${index + 1}:number:`,
      ),
      span: gallerySpan(index, photos.length),
    }));
  });
  protected readonly zoomLabel = $localize`:@@accommodation.gallery.zoom:Agrandir la photo`;

  protected readonly amenities = computed((): AmenityItem[] => {
    const icons = this.icons();
    const fallback = icons.get(FALLBACK_ICON) ?? [];
    return this.accommodation().amenities.map((amenity) => ({
      ...amenityParts(amenity.label[this.lang]),
      shapes: (amenity.icon ? icons.get(amenity.icon) : null) ?? fallback,
    }));
  });

  private readonly lightbox = viewChild.required(LightboxComponent);

  constructor() {
    inject(ActivatedRoute)
      .data.pipe(takeUntilDestroyed())
      .subscribe((data) => this.updateSeo(data['accommodation'] as Accommodation));
  }

  /** Clic ou Entrée sur une photo : agrandissement (`detail === 0` : clavier). */
  protected openPhoto(event: MouseEvent, index: number): void {
    event.preventDefault();
    this.lightbox().open(index, event.detail === 0);
  }

  private updateSeo(accommodation: Accommodation): void {
    const lang = this.lang;
    const name = accommodation.name[lang];
    const slug = accommodation.slug;
    const image = heroPhoto(accommodation);
    this.seo.update({
      title: $localize`:@@accommodation.pageTitle:${name}:name: · Rysara Hôtel Dakar`,
      description: accommodation.intro[lang],
      page: { key: 'accommodationDetail', params: { slug } },
      // Image de partage : la photo de la bannière, avec son texte alternatif.
      image: image?.path,
      imageAlt: image ? photoAlt(image, lang, name) : undefined,
      jsonLd: ({ siteUrl }) => [
        breadcrumbJsonLd([
          {
            name: $localize`:@@breadcrumb.home:Accueil`,
            url: siteUrl + absolutePath('home', lang),
          },
          {
            name: $localize`:@@breadcrumb.accommodations:Nos hébergements`,
            url: siteUrl + absolutePath('accommodations', lang),
          },
          { name, url: siteUrl + absolutePath('accommodationDetail', lang, { slug }) },
        ]),
      ],
    });
  }
}
