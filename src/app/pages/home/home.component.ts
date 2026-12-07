import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { Accommodation } from '../../core/data/accommodation/accommodation.model';
import { AccommodationService } from '../../core/data/accommodation/accommodation.service';
import { RevealDirective } from '../../shared/directives/reveal.directive';
import { LocalizedPipe } from '../../shared/pipes/localized.pipe';
import { RoutePathPipe } from '../../shared/pipes/route-path.pipe';

/** Hébergements de l'essai de l'API : en cours, reçus, ou API indisponible. */
type AccommodationsState =
  | { readonly state: 'loading' }
  | { readonly state: 'ready'; readonly list: readonly Accommodation[] }
  | { readonly state: 'error' };

/**
 * Accueil PROVISOIRE : sert à tester la mise en page commune (en-tête, défilement, ancres,
 * apparitions, rideau) et la couche API (liste des hébergements lue par le serveur, liens vers les
 * fiches provisoires). Si l'API ne répond pas, la page reste affichée avec un message à la place de
 * la liste. Il sera remplacé par la vraie page d'accueil.
 */
@Component({
  selector: 'ry-home',
  imports: [RouterLink, RevealDirective, RoutePathPipe, LocalizedPipe],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
})
export class HomeComponent {
  /** Blocs de texte provisoires, pour allonger la page. */
  protected readonly blocks = [1, 2, 3, 4];

  protected readonly accommodations = toSignal(
    inject(AccommodationService)
      .list()
      .pipe(
        map((list): AccommodationsState => ({ state: 'ready', list })),
        catchError(() => of<AccommodationsState>({ state: 'error' })),
      ),
    { initialValue: { state: 'loading' } as AccommodationsState },
  );

  protected readonly accommodationList = computed(() => {
    const value = this.accommodations();
    return value.state === 'ready' ? value.list : [];
  });
}
