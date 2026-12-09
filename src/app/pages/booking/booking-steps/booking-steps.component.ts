import { Component, computed, inject } from '@angular/core';
import { BOOKING_STEPS, BookingStep } from '../../../core/booking/booking-query';
import { BookingStore } from '../booking.store';

interface StepButton {
  readonly step: BookingStep;
  readonly number: string;
  readonly label: string;
}

const stepIndex = (step: BookingStep) => BOOKING_STEPS.indexOf(step);

/**
 * Étapes de la réservation sous le titre de la page (`ol.steps`) : l'étape en cours, les étapes
 * passées (cliquables pour y revenir), les suivantes désactivées tant qu'elles ne sont pas atteintes.
 */
@Component({
  selector: 'ol[ry-booking-steps]',
  templateUrl: './booking-steps.component.html',
  styleUrl: './booking-steps.component.css',
  host: { class: 'steps' },
})
export class BookingStepsComponent {
  protected readonly store = inject(BookingStore);

  /** « Confirmation » mène à la vérification de la demande (l'étape Merci n'a pas de bouton). */
  protected readonly buttons: readonly StepButton[] = [
    { step: 'stay', number: '01', label: $localize`:@@booking.steps.stay:Séjour` },
    { step: 'details', number: '02', label: $localize`:@@booking.steps.details:Coordonnées` },
    { step: 'review', number: '03', label: $localize`:@@booking.steps.review:Confirmation` },
  ];

  private readonly current = computed(() => stepIndex(this.store.step()));
  private readonly finished = computed(() => this.store.step() === 'done');

  protected isCurrent(step: BookingStep): boolean {
    return stepIndex(step) === this.current();
  }

  protected isDone(step: BookingStep): boolean {
    return this.finished() || stepIndex(step) < this.current();
  }

  protected isDisabled(step: BookingStep): boolean {
    return this.finished() || stepIndex(step) > stepIndex(this.store.reached());
  }
}
