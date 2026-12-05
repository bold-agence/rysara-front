import { Routes } from '@angular/router';
import { BUILD_LANG } from './core/i18n/current-lang';
import { ROUTE_PATHS } from './core/i18n/route-paths';
import { pageTransitionGuard } from './core/navigation/page-transition.guard';

const paths = {
  home: ROUTE_PATHS.home[BUILD_LANG],
};

/**
 * Routes du site. Les chemins viennent de la table ROUTE_PATHS dans la langue de la construction
 * (le français à la racine, l'anglais sous /en/). Chaque page déclare sa clé (`data.routeKey`) : elle
 * sert au lien vers l'autre langue et au lien actif du menu.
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
        title: $localize`:@@home.draft.pageTitle:Rysara Hôtel Dakar`,
        data: { routeKey: 'home' },
        loadComponent: () =>
          import('./pages/home/home.component').then((module) => module.HomeComponent),
      },
      {
        path: '**',
        title: $localize`:@@notFound.pageTitle:Page introuvable · Rysara Hôtel Dakar`,
        loadComponent: () =>
          import('./pages/not-found/not-found.component').then(
            (module) => module.NotFoundComponent,
          ),
      },
    ],
  },
];
