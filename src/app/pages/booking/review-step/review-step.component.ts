import { Component, computed, inject } from '@angular/core';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { ARRIVAL_TIMES } from '../booking-details';
import { cardPrice, extraName, formatDate, partyLabel } from '../booking-texts';
import { BookingStore } from '../booking.store';

interface RecapRow {
  readonly label: string;
  readonly value: string;
  /** Ligne sur toute la largeur (demandes particulières). */
  readonly full: boolean;
}

/**
 * Étape Vérification (`section.res-step`, rysara.js : étape 4 et renderRecap) : la demande telle
 * qu'elle sera envoyée, puis « Envoyer ma demande ». L'estimation est celle de l'API (devis).
 * Le bouton est désactivé pendant l'envoi : une seule demande par clic.
 */
@Component({
  selector: 'section[ry-review-step]',
  templateUrl: './review-step.component.html',
  styleUrl: './review-step.component.css',
  host: { class: 'res-step on', 'data-step': '4', 'aria-labelledby': 't4' },
})
export class ReviewStepComponent {
  protected readonly store = inject(BookingStore);
  private readonly lang = inject(CURRENT_LANG);

  protected readonly sendText = $localize`:@@booking.review.send:Envoyer ma demande`;
  protected readonly sendingText = $localize`:@@booking.review.sending:Envoi…`;

  protected readonly rows = computed<RecapRow[]>(() => {
    const store = this.store;
    const search = store.search();
    const details = store.details();
    const accommodation = store.selected();
    const name = accommodation ? accommodation.name[this.lang] : '–';
    const time = ARRIVAL_TIMES.find((item) => item.value === details.arrivalTime);
    const row = (label: string, value: string, full = false): RecapRow => ({ label, value, full });
    const rows = [
      row(
        $localize`:@@booking.recap.accommodation:Hébergement`,
        search.rooms > 1 ? `${name} × ${search.rooms}` : name,
      ),
      row($localize`:@@booking.summary.estimate:Estimation`, this.estimateText()),
      row(
        $localize`:@@booking.summary.checkIn:Arrivée`,
        formatDate(search.checkIn, this.lang, 'long'),
      ),
      row(
        $localize`:@@booking.summary.checkOut:Départ`,
        formatDate(search.checkOut, this.lang, 'long'),
      ),
      row(
        $localize`:@@booking.summary.guests:Invités`,
        partyLabel(search.adults, search.children, search.rooms),
      ),
      row(
        $localize`:@@booking.recap.arrivalTime:Heure d'arrivée`,
        time ? time.label() : $localize`:@@booking.recap.timeUnknown:Non précisée`,
      ),
      // Après une paire de lignes : la grille à deux colonnes reste alignée.
      ...this.servicesRows(),
      row(
        $localize`:@@booking.recap.name:Nom`,
        `${details.firstName.trim()} ${details.lastName.trim()}`.trim(),
      ),
      row($localize`:@@booking.field.phone:Téléphone`, details.phone.trim()),
      row($localize`:@@booking.field.email:E-mail`, details.email.trim()),
      row($localize`:@@booking.recap.country:Pays`, details.country.trim() || '–'),
    ];
    const message = details.message.trim();
    if (message) {
      rows.push(row($localize`:@@booking.field.message:Demandes particulières`, message, true));
    }
    return rows;
  });

  /** Services envoyés, sur toute la largeur : « Transfert, Voiture avec chauffeur · 2 jours ». */
  private servicesRows(): RecapRow[] {
    const chosen = this.store.chosenExtras();
    if (!chosen.length) {
      return [];
    }
    return [
      {
        label: $localize`:@@booking.recap.services:Services`,
        value: chosen.map(({ extra, days }) => extraName(extra.name[this.lang], days)).join(', '),
        full: true,
      },
    ];
  }

  /**
   * « 507 500 FCFA · 3 nuits × 132 500 FCFA · services compris » : montant de l'API, détail de la
   * carte, et la mention des services chiffrés qu'il contient (aucun montant calculé ici).
   */
  private estimateText(): string {
    const store = this.store;
    const estimate = store.estimate();
    if (!estimate) {
      return '–';
    }
    const parts = [estimate.text];
    const accommodation = store.selected();
    const entry = accommodation
      ? store.availabilityForPrices()?.get(accommodation.slug)
      : undefined;
    if (accommodation && entry) {
      parts.push(
        cardPrice(accommodation, entry, store.nights(), store.search().rooms, this.lang).detail,
      );
    }
    if (estimate.quote?.extras.some((line) => line.amount !== null)) {
      parts.push($localize`:@@booking.recap.withServices:services compris`);
    }
    return parts.join(' · ');
  }
}
