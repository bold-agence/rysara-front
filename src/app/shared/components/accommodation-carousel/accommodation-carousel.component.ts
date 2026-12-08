import { NgOptimizedImage } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  NARROW_SPACE,
  carouselInfo,
  formatAmount,
  photoAlt,
  startingPrice,
} from '../../../core/data/accommodation/accommodation-display';
import { Accommodation } from '../../../core/data/accommodation/accommodation.model';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { DragScrollDirective } from '../../directives/drag-scroll.directive';
import { RoutePathPipe } from '../../pipes/route-path.pipe';

/** Carte du carrousel, préparée une fois (textes du template, rysara.js). */
interface CarouselCard {
  readonly slug: string;
  readonly name: string;
  readonly image: string | null;
  readonly alt: string;
  readonly info: string;
  readonly price: string | null;
  readonly unit: string;
}

/**
 * Pas d'un défilement : largeur d'une carte + 20 px, comme rysara.js (même nombre de points que le
 * template, même quand l'écart réel entre les cartes est plus grand, sur l'accueil).
 */
const STEP_EXTRA = 20;
/** Marge (px) sous laquelle le carrousel est considéré au début ou à la fin. */
const EDGE = 4;

/**
 * Carrousel des hébergements (accueil, et « Nos autres hébergements » d'une fiche) : cartes, flèches
 * (cachées aux extrémités), points recalculés quand la taille change.
 * - Au doigt : défilement natif avec son élan et l'aimantation du CSS (scroll-snap) ; à la souris :
 *   glisser (DragScrollDirective).
 * - Fluidité : mesures dans une image d'animation (requestAnimationFrame), après un défilement ou un
 *   changement de taille (ResizeObserver), jamais pendant une animation ; écouteur passif.
 * - Rendu serveur : un point et la flèche « précédent » cachée, comme le template avant la mesure.
 */
@Component({
  selector: 'ry-accommodation-carousel',
  imports: [NgOptimizedImage, RouterLink, RoutePathPipe, DragScrollDirective],
  templateUrl: './accommodation-carousel.component.html',
  styleUrl: './accommodation-carousel.component.css',
})
export class AccommodationCarouselComponent {
  readonly accommodations = input.required<readonly Accommodation[]>();

  private readonly lang = inject(CURRENT_LANG);
  protected readonly labels = {
    region: $localize`:@@shared.carousel.region:Hébergements`,
    previous: $localize`:@@shared.carousel.previous:Hébergement précédent`,
    next: $localize`:@@shared.carousel.next:Hébergement suivant`,
    see: $localize`:@@shared.carousel.see:Voir`,
    from: $localize`:@@shared.carousel.from:dès`,
    goTo: $localize`:@@shared.carousel.goTo:Aller à la position`,
  };
  private readonly units = {
    night: $localize`:@@shared.carousel.night:nuit`,
    week: $localize`:@@shared.carousel.week:sem.`,
  };

  protected readonly cards = computed(() =>
    this.accommodations().map((accommodation): CarouselCard => {
      const name = accommodation.name[this.lang];
      const price = startingPrice(accommodation);
      return {
        slug: accommodation.slug,
        name,
        image: accommodation.cover?.path ?? null,
        alt: accommodation.cover ? photoAlt(accommodation.cover, this.lang, name) : name,
        info: carouselInfo(accommodation, this.lang),
        price: price
          ? formatAmount(price.amount, this.lang, NARROW_SPACE) + NARROW_SPACE + 'FCFA'
          : null,
        unit: price ? this.units[price.unit] : '',
      };
    }),
  );

  /** Nombre de points, point actif, flèches : mesurés dans le navigateur. */
  protected readonly dotCount = signal(1);
  protected readonly activeDot = signal(0);
  protected readonly atStart = signal(true);
  protected readonly atEnd = signal(false);
  protected readonly dots = computed(() => Array.from({ length: this.dotCount() }, (_, i) => i));

  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');
  private step = 0;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const track = this.track().nativeElement;
      let frame = 0;
      const schedule = (remeasure: boolean) => {
        if (remeasure) {
          this.step = 0;
        }
        if (!frame) {
          frame = requestAnimationFrame(() => {
            frame = 0;
            this.measure(track);
          });
        }
      };
      const onScroll = () => schedule(false);
      track.addEventListener('scroll', onScroll, { passive: true });
      const resize = new ResizeObserver(() => schedule(true));
      resize.observe(track);
      destroyRef.onDestroy(() => {
        track.removeEventListener('scroll', onScroll);
        resize.disconnect();
        cancelAnimationFrame(frame);
      });
    });
  }

  protected previous(): void {
    this.track().nativeElement.scrollBy({ left: -this.currentStep() });
  }

  protected next(): void {
    this.track().nativeElement.scrollBy({ left: this.currentStep() });
  }

  protected goTo(index: number): void {
    this.track().nativeElement.scrollTo({ left: index * this.currentStep() });
  }

  private currentStep(): number {
    if (!this.step) {
      const first = this.track().nativeElement.firstElementChild as HTMLElement | null;
      this.step = first ? first.offsetWidth + STEP_EXTRA : 0;
    }
    return this.step;
  }

  /** Une seule lecture groupée des tailles, puis mise à jour des signaux (rysara.js : sync, buildDots). */
  private measure(track: HTMLElement): void {
    const step = this.currentStep();
    if (!step) {
      return;
    }
    const scrollLeft = track.scrollLeft;
    const maxScroll = track.scrollWidth - track.clientWidth;
    this.dotCount.set(Math.max(0, Math.round(maxScroll / step)) + 1);
    this.activeDot.set(Math.round(scrollLeft / step));
    this.atStart.set(scrollLeft < EDGE);
    this.atEnd.set(scrollLeft > maxScroll - EDGE);
  }
}
