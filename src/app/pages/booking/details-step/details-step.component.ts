import { Component, ElementRef, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RoutePathPipe } from '../../../shared/pipes/route-path.pipe';
import { ARRIVAL_TIMES, FIELD_MAX_LENGTH, GuestField } from '../booking-details';
import { BookingStore } from '../booking.store';

interface TextField {
  readonly name: GuestField;
  readonly id: string;
  /** Nom du template (`fname`, `tel`…) : l'autoremplissage du navigateur s'en sert aussi. */
  readonly htmlName: string;
  readonly type: 'text' | 'email' | 'tel';
  readonly autocomplete: string;
  readonly label: string;
  readonly placeholder: string | null;
  readonly required: boolean;
}

/**
 * Étape Coordonnées (`section.res-step`, rysara.js : étape 3) : formulaire du template, champ piège,
 * conditions (nouvel onglet). « Vérifier ma demande » contrôle les champs ; le premier à corriger
 * reçoit le focus. Les coordonnées restent en mémoire (jamais gardées dans le navigateur).
 */
@Component({
  selector: 'section[ry-details-step]',
  imports: [RouterLink, RoutePathPipe],
  templateUrl: './details-step.component.html',
  styleUrl: './details-step.component.css',
  host: { class: 'res-step on', 'data-step': '3', 'aria-labelledby': 't3' },
})
export class DetailsStepComponent {
  protected readonly store = inject(BookingStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly maxLength = FIELD_MAX_LENGTH;
  protected readonly arrivalTimes = ARRIVAL_TIMES;
  protected readonly messagePlaceholder = $localize`:@@booking.field.messagePlaceholder:Occasion spéciale, allergies, préférences…`;

  protected readonly textFields: readonly TextField[] = [
    {
      name: 'firstName',
      id: 'rsFirst',
      htmlName: 'fname',
      type: 'text',
      autocomplete: 'given-name',
      label: $localize`:@@booking.field.firstName:Prénom`,
      placeholder: null,
      required: true,
    },
    {
      name: 'lastName',
      id: 'rsLast',
      htmlName: 'lname',
      type: 'text',
      autocomplete: 'family-name',
      label: $localize`:@@booking.field.lastName:Nom`,
      placeholder: null,
      required: true,
    },
    {
      name: 'email',
      id: 'rsMail',
      htmlName: 'email',
      type: 'email',
      autocomplete: 'email',
      label: $localize`:@@booking.field.email:E-mail`,
      placeholder: null,
      required: true,
    },
    {
      name: 'phone',
      id: 'rsTel',
      htmlName: 'tel',
      type: 'tel',
      autocomplete: 'tel',
      label: $localize`:@@booking.field.phone:Téléphone`,
      placeholder: '+221 …',
      required: true,
    },
    {
      name: 'country',
      id: 'rsCountry',
      htmlName: 'country',
      type: 'text',
      autocomplete: 'country-name',
      label: $localize`:@@booking.field.country:Pays de résidence`,
      placeholder: null,
      required: false,
    },
  ];

  private readonly fieldIds: Readonly<Record<GuestField, string>> = {
    firstName: 'rsFirst',
    lastName: 'rsLast',
    email: 'rsMail',
    phone: 'rsTel',
    country: 'rsCountry',
    arrivalTime: 'rsTime',
    message: 'rsMsg',
  };

  protected invalid(field: GuestField): boolean {
    return !!this.store.fieldErrors()[field];
  }

  protected valueOf(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement).value;
  }

  /** « Vérifier ma demande » : l'étape Vérification, ou le focus sur ce qui est à corriger. */
  continue(): void {
    const check = this.store.checkDetails();
    if (check === 'ok') {
      this.store.goTo('review');
      return;
    }
    const id = check === 'terms' ? 'rsCgv' : this.fieldIds[check];
    this.host.nativeElement.querySelector<HTMLElement>(`#${id}`)?.focus();
  }
}
