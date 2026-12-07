import { Routes } from '@angular/router';
import { BUILD_LANG } from './core/i18n/current-lang';
import { ROUTE_PATHS } from './core/i18n/route-paths';
import { pageTransitionGuard } from './core/navigation/page-transition.guard';
import { STATUS_PAGE_PATHS, internalNavigationOnly } from './core/navigation/status-pages';
import { RouteSeo } from './core/seo/seo.model';
import { homeDescription, homeTitle } from './core/seo/site-texts';
import { hotelJsonLd } from './core/seo/structured-data';
import { accommodationResolver } from './pages/accommodation-detail/accommodation.resolver';

const paths = {
  home: ROUTE_PATHS.home[BUILD_LANG],
  accommodationDetail: ROUTE_PATHS.accommodationDetail[BUILD_LANG],
};

const notFoundRoute = {
  title: $localize`:@@notFound.pageTitle:Page introuvable · Rysara Hôtel Dakar`,
  data: {
    seo: {
      description: $localize`:@@notFound.metaDescription:Page introuvable`,
      noindex: true,
    } satisfies RouteSeo,
  },
  loadComponent: () =>
    import('./pages/not-found/not-found.component').then((module) => module.NotFoundComponent),
};

/**
 * Routes du site. Les chemins viennent de la table ROUTE_PATHS dans la langue de la construction
 * (le français à la racine, l'anglais sous /en/). Chaque page déclare sa clé (`data.routeKey`) : elle
 * sert au lien vers l'autre langue, au lien actif du menu et à l'adresse canonique ; ses balises de
 * référencement sont dans `data.seo` (ou posées par la page quand elles dépendent de l'API).
 * La route parente fait tomber le rideau avant chaque changement de page.
 */
export const routes: Routes = [
  {
    path: '',
    canActivateChild: [pageTransitionGuard],
    children: [
      {
        path: paths.home,
        pathMatch: 'full',
        title: homeTitle(),
        data: {
          routeKey: 'home',
          seo: { description: homeDescription(), jsonLd: (context) => [hotelJsonLd(context)] },
        } satisfies { routeKey: string; seo: RouteSeo },
        loadComponent: () =>
          import('./pages/home/home.component').then((module) => module.HomeComponent),
      },
      {
        // Fiche PROVISOIRE (essai de la couche API) ; balises posées par la page.
        path: paths.accommodationDetail,
        data: { routeKey: 'accommodationDetail' },
        resolve: { accommodation: accommodationResolver },
        loadComponent: () =>
          import('./pages/accommodation-detail/accommodation-detail.component').then(
            (module) => module.AccommodationDetailComponent,
          ),
      },
      // Pages d'erreur affichées par un resolver sous l'adresse demandée (jamais ouvertes directement).
      { path: STATUS_PAGE_PATHS.notFound, canMatch: [internalNavigationOnly], ...notFoundRoute },
      {
        path: STATUS_PAGE_PATHS.unavailable,
        canMatch: [internalNavigationOnly],
        title: $localize`:@@unavailable.pageTitle:Service momentanément indisponible · Rysara Hôtel Dakar`,
        data: {
          seo: {
            description: $localize`:@@unavailable.metaDescription:Service momentanément indisponible`,
            noindex: true,
          } satisfies RouteSeo,
        },
        loadComponent: () =>
          import('./pages/service-unavailable/service-unavailable.component').then(
            (module) => module.ServiceUnavailableComponent,
          ),
      },
      { path: '**', ...notFoundRoute },
    ],
  },
];
