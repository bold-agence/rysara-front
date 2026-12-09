import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { BookingStep } from '../../core/booking/booking-query';
import { BodyClassService } from '../../core/platform/body-class.service';
import { ScrollEventsService } from '../../core/scroll/scroll-events.service';
import { SmoothScrollService } from '../../core/scroll/smooth-scroll.service';
import { SimpleHeroComponent } from '../../shared/components/simple-hero/simple-hero.component';
import { BookingMobileBarComponent } from './booking-mobile-bar/booking-mobile-bar.component';
import { BookingStepsComponent } from './booking-steps/booking-steps.component';
import { BookingSummaryComponent } from './booking-summary/booking-summary.component';
import { BookingData } from './booking.resolver';
import { BookingStore } from './booking.store';
import { DetailsStepComponent } from './details-step/details-step.component';
import { DoneStepComponent } from './done-step/done-step.component';
import { ReviewStepComponent } from './review-step/review-step.component';
import { StayStepComponent } from './stay-step/stay-step.component';

/**
 * Page Réservation : bannière et étapes, étape en cours, récapitulatif, barre du bas (téléphone).
 * - L'état (adresse, sessionStorage, disponibilités, devis) est dans BookingStore, propre à la page.
 * - Rendue sur le serveur avec la recherche de l'adresse ; sessionStorage et l'API sont lus après
 *   l'hydratation (même HTML des deux côtés).
 * - Classe `page-resa` sur <body> : en-tête noir dès le haut, barre « Réserver » masquée.
 */
@Component({
  selector: 'ry-booking',
  imports: [
    SimpleHeroComponent,
    BookingStepsComponent,
    StayStepComponent,
    DetailsStepComponent,
    ReviewStepComponent,
    DoneStepComponent,
    BookingSummaryComponent,
    BookingMobileBarComponent,
  ],
  providers: [BookingStore],
  templateUrl: './booking.component.html',
  styleUrl: './booking.component.css',
})
export class BookingComponent {
  protected readonly store = inject(BookingStore);
  private readonly scroll = inject(SmoothScrollService);
  private readonly injector = inject(Injector);
  private readonly app = viewChild.required<ElementRef<HTMLElement>>('app');
  private readonly stayStep = viewChild(StayStepComponent);

  protected readonly calendarOpen = computed(() => !!this.stayStep()?.calendarMode());

  protected readonly hero = {
    kicker: $localize`:@@booking.hero.kicker:Rysara Hôtel · Dakar`,
    heading: $localize`:@@booking.hero.title:Réservation`,
  };

  constructor() {
    const data = inject(ActivatedRoute).snapshot.data['booking'] as BookingData;
    this.store.init(data.accommodations, data.extras);

    const bodyClass = inject(BodyClassService);
    const scrollEvents = inject(ScrollEventsService);
    bodyClass.toggle('page-resa', true);
    inject(DestroyRef).onDestroy(() => bodyClass.toggle('page-resa', false));

    afterNextRender(() => {
      // En-tête noir tout de suite (classe posée), puis sessionStorage et appels à l'API.
      scrollEvents.refresh();
      this.store.start();
    });
    this.followSteps();
  }

  /** « Continuer » de la barre du bas : même vérification que le bouton de l'étape. */
  protected continueStay(): void {
    this.stayStep()?.continue();
  }

  /**
   * Changement d'étape : la page remonte au début du parcours, le focus va au titre de l'étape (ou au
   * premier champ à corriger, quand l'API a refusé une coordonnée).
   */
  private followSteps(): void {
    let previous: BookingStep | null = null;
    effect(() => {
      const step = this.store.step();
      if (previous !== null && step !== previous) {
        afterNextRender(() => this.showStep(), { injector: this.injector });
      }
      previous = step;
    });
  }

  private showStep(): void {
    const app = this.app().nativeElement;
    const step = app.querySelector<HTMLElement>('.res-step.on');
    // Merci sur téléphone (rysara.js : go(5)) : le récapitulatif est au-dessus, on amène « Merci ».
    const summary = app.querySelector<HTMLElement>('.res-sum');
    const stacked =
      this.store.step() === 'done' &&
      !!step &&
      !!summary &&
      summary.getBoundingClientRect().bottom <= step.getBoundingClientRect().top;
    const target = stacked && step ? step : app;
    const top =
      target.getBoundingClientRect().top +
      window.scrollY -
      (this.scroll.headerHeight() + (stacked ? 24 : 10));
    if (window.scrollY > top || (stacked && Math.abs(window.scrollY - top) > 40)) {
      this.scroll.scrollToY(top, 1);
    }
    const focus =
      step?.querySelector<HTMLElement>('.rf.invalid :is(input, select, textarea)') ??
      step?.querySelector<HTMLElement>('.res-step__title');
    focus?.focus({ preventScroll: true });
  }
}
