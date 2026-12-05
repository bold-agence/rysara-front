import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RevealDirective } from '../../shared/directives/reveal.directive';
import { RoutePathPipe } from '../../shared/pipes/route-path.pipe';

/**
 * Accueil PROVISOIRE : sert à tester la mise en page commune (en-tête, défilement, ancres,
 * apparitions, rideau). Il sera remplacé par la vraie page d'accueil.
 */
@Component({
  selector: 'ry-home',
  imports: [RouterLink, RevealDirective, RoutePathPipe],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
})
export class HomeComponent {
  /** Blocs de texte provisoires, pour allonger la page. */
  protected readonly blocks = [1, 2, 3, 4];
}
