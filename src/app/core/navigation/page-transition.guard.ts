import { CanActivateChildFn } from '@angular/router';
import { inject } from '@angular/core';
import { PageTransitionService } from './page-transition.service';

/**
 * Garde posé sur la route parente de toutes les pages : avant d'afficher une autre page, le rideau
 * tombe (780 ms). Une ancre dans la même page ne repasse pas par ce garde.
 */
export const pageTransitionGuard: CanActivateChildFn = () =>
  inject(PageTransitionService).beforeNavigate();
