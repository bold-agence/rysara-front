import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CONTACT_FORM_ANCHOR } from '../../../core/navigation/anchors';
import { RevealDirective } from '../../../shared/directives/reveal.directive';
import { RoutePathPipe } from '../../../shared/pipes/route-path.pipe';

interface Excursion {
  readonly name: string;
  readonly text: string;
  readonly photo: string;
}

/**
 * Quartier et excursions (`.excu`) : quatre lieux ; le survol ou le clic sur un nom change la photo.
 * Sous chaque photo, un fond « Photo à venir » reste visible si le fichier manque. « Contactez-nous »
 * mène au formulaire de Contact, sujet « Un séjour » choisi (?sujet=sejour#formulaire).
 */
@Component({
  selector: 'section[ry-excursions]',
  imports: [RouterLink, RoutePathPipe, RevealDirective],
  templateUrl: './excursions.component.html',
  styleUrl: './excursions.component.css',
  host: { class: 'section excu', id: 'excursions' },
})
export class ExcursionsComponent {
  protected readonly contactQuery = { sujet: 'sejour' };
  protected readonly formAnchor = CONTACT_FORM_ANCHOR;
  protected readonly excursions: readonly Excursion[] = [
    {
      name: $localize`:@@home.excursions.bandia.name:Réserve de Bandia`,
      text: $localize`:@@home.excursions.bandia.text:Safari en 4x4 à environ une heure de Dakar : girafes, rhinocéros, zèbres et antilopes en liberté.`,
      photo: '/assets/excursions/bandia.webp',
    },
    {
      name: $localize`:@@home.excursions.retba.name:Le lac Retba`,
      text: $localize`:@@home.excursions.retba.text:Le célèbre Lac Rose, dont les eaux se teintent de rose, et la récolte traditionnelle du sel.`,
      photo: '/assets/excursions/retba.webp',
    },
    {
      name: $localize`:@@home.excursions.goree.name:Île de Gorée`,
      text: $localize`:@@home.excursions.goree.text:À une vingtaine de minutes en chaloupe : ruelles colorées, Maison des Esclaves, site classé à l'UNESCO.`,
      photo: '/assets/excursions/goree.webp',
    },
    {
      name: $localize`:@@home.excursions.somone.name:La Somone`,
      text: $localize`:@@home.excursions.somone.text:Lagune et réserve naturelle de la Petite-Côte : mangroves, oiseaux et balade en pirogue.`,
      photo: '/assets/excursions/somone.webp',
    },
  ];
  protected readonly comingSoon = $localize`:@@home.excursions.comingSoon:Photo à venir`;
  protected readonly current = signal(0);
  /** Photos absentes : leur fond « Photo à venir » reste seul. */
  protected readonly missing = signal<ReadonlySet<number>>(new Set());

  protected markMissing(index: number): void {
    this.missing.update((missing) => new Set(missing).add(index));
  }

  protected number(index: number): string {
    return String(index + 1).padStart(2, '0');
  }
}
