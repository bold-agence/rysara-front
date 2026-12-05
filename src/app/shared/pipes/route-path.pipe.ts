import { Pipe, PipeTransform, inject } from '@angular/core';
import { CURRENT_LANG } from '../../core/i18n/current-lang';
import { RouteKey, RouteParams, routerPath } from '../../core/i18n/route-paths';

/**
 * Chemin d'une page dans la langue courante, pour `routerLink` :
 * `'ourHotel' | routePath` → `/notre-hotel` (FR) ou `/our-hotel` (EN, sous /en/).
 */
@Pipe({ name: 'routePath' })
export class RoutePathPipe implements PipeTransform {
  private readonly lang = inject(CURRENT_LANG);

  transform(key: RouteKey, params?: RouteParams): string {
    return routerPath(key, this.lang, params);
  }
}
