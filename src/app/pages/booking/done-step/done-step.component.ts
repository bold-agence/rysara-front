import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HotelInfoStore } from '../../../core/data/settings/hotel-info.store';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { RoutePathPipe } from '../../../shared/pipes/route-path.pipe';
import { extraName, lineDays, money, onQuoteText } from '../booking-texts';
import { BookingStore } from '../booking.store';

/**
 * Étape Merci (`section.res-step.res-done`, rysara.js : étape 5) : demande enregistrée, avec la
 * référence et le montant renvoyés par l'API (null = sur devis). Sans référence (champ piège
 * rempli), la ligne n'est pas affichée.
 */
@Component({
  selector: 'section[ry-done-step]',
  imports: [RouterLink, RoutePathPipe],
  templateUrl: './done-step.component.html',
  styleUrl: './done-step.component.css',
  host: { class: 'res-step res-done on', 'data-step': '5', 'aria-labelledby': 't5' },
})
export class DoneStepComponent {
  private readonly store = inject(BookingStore);
  private readonly lang = inject(CURRENT_LANG);

  /** Téléphone et e-mail de l'API ; sans eux, pas de « Pour toute question ». */
  protected readonly hotel = inject(HotelInfoStore).info;

  protected readonly title = computed(() => {
    const firstName = this.store.done()?.firstName ?? '';
    return $localize`:@@booking.done.title:Merci, ${firstName}:firstName:`;
  });

  protected readonly reference = computed(() => this.store.done()?.result.reference ?? null);

  /** Services de la demande, tels que l'API les a enregistrés (« … · 2 jours »), ou null. */
  protected readonly services = computed(() => {
    const lines = this.store.done()?.result.extras ?? [];
    return lines.length
      ? lines.map((line) => extraName(line.name[this.lang], lineDays(line))).join(', ')
      : null;
  });

  protected readonly amount = computed(() => {
    const amount = this.store.done()?.result.amount ?? null;
    return amount === null ? onQuoteText() : money(amount, this.lang);
  });
}
