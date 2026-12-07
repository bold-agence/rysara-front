import { Injectable, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { CURRENT_LANG } from './current-lang';
import { Lang, LANGS, RouteKey, RouteParams, absolutePath, isRouteKey } from './route-paths';

/** Page courante telle que la table des chemins la connaît. */
export interface CurrentPage {
  /** Clé de la page, ou `null` pour une adresse inconnue (404). */
  readonly key: RouteKey | null;
  readonly params: RouteParams;
}

/** Lien vers la page courante dans une langue (bouton FR/EN). */
export interface LanguageLink {
  readonly lang: Lang;
  readonly href: string;
  readonly current: boolean;
}

/** Lit la clé (`data.routeKey`) et les paramètres de la route la plus profonde. */
export function pageOf(root: ActivatedRouteSnapshot): CurrentPage {
  let route = root;
  const params: Record<string, string> = {};
  while (route.firstChild) {
    route = route.firstChild;
    Object.assign(params, route.params);
  }
  const key = route.data['routeKey'];
  return { key: isRouteKey(key) ? key : null, params };
}

/**
 * Page courante et liens vers la même page dans chaque langue.
 * Une adresse inconnue (404) renvoie vers l'accueil de l'autre langue.
 */
@Injectable({ providedIn: 'root' })
export class LocalizedRouteService {
  private readonly router = inject(Router);
  readonly lang = inject(CURRENT_LANG);

  readonly page = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => pageOf(this.router.routerState.snapshot.root)),
    ),
    { initialValue: pageOf(this.router.routerState.snapshot.root) },
  );

  readonly languageLinks = computed<readonly LanguageLink[]>(() => {
    const { key, params } = this.page();
    return LANGS.map((lang) => ({
      lang,
      href: absolutePath(key ?? 'home', lang, key ? params : {}),
      current: lang === this.lang,
    }));
  });
}
