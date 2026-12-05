import { Component, inject } from '@angular/core';
import { PageTransitionService } from '../../core/navigation/page-transition.service';

/**
 * Écran de chargement et rideau entre les pages : logo qui s'ouvre, ligne, puis le rideau se lève.
 * Toute la logique (durées, classes `done` et `leaving`) est dans PageTransitionService.
 */
@Component({
  selector: 'div[ry-loader]',
  templateUrl: './loader.component.html',
  styleUrl: './loader.component.css',
  host: {
    class: 'loader',
    id: 'loader',
    'aria-hidden': 'true',
    '[class.done]': 'transition.loaderDone()',
    '[class.leaving]': 'transition.leaving()',
  },
})
export class LoaderComponent {
  protected readonly transition = inject(PageTransitionService);
}
