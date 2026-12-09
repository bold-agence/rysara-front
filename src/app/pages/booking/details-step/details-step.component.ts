import { Component, inject } from '@angular/core';
import { BookingStore } from '../booking.store';

/**
 * Étape Coordonnées (`section.res-step`). Le formulaire et l'envoi de la demande arrivent avec la
 * deuxième partie du parcours ; on peut déjà revenir à l'étape Séjour.
 */
@Component({
  selector: 'section[ry-details-step]',
  templateUrl: './details-step.component.html',
  styleUrl: './details-step.component.css',
  host: { class: 'res-step on', 'data-step': '3', 'aria-labelledby': 't3' },
})
export class DetailsStepComponent {
  protected readonly store = inject(BookingStore);
}
