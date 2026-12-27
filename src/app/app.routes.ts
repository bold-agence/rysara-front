import { Route, Routes } from '@angular/router';
import { BUILD_LANG } from './core/i18n/current-lang';
import { ROUTE_PATHS, RouteKey, absolutePath } from './core/i18n/route-paths';
import { pageTransitionGuard } from './core/navigation/page-transition.guard';
import { STATUS_PAGE_PATHS, internalNavigationOnly } from './core/navigation/status-pages';
import { RouteSeo } from './core/seo/seo.model';
import { homeDescription, homeTitle } from './core/seo/site-texts';
import { breadcrumbJsonLd, hotelJsonLd } from './core/seo/structured-data';
import { accommodationResolver } from './pages/accommodation-detail/accommodation.resolver';
import { accommodationsResolver } from './pages/accommodations/accommodations.resolver';
import { bookingResolver } from './pages/booking/booking.resolver';
import { extraPricesResolver } from './core/data/extra/extra-prices.resolver';
import { hotelInfoResolver } from './core/data/settings/hotel-info.resolver';

const paths = {
  home: ROUTE_PATHS.home[BUILD_LANG],
  accommodationDetail: ROUTE_PATHS.accommodationDetail[BUILD_LANG],
};

/** Premier maillon du fil d'Ariane des pages de présentation. */
const homeCrumb = (): string => $localize`:@@seo.breadcrumbHome:Accueil`;

/**
 * Page fixe de la table des chemins : titre, description, et soit le fil d'Ariane (pages indexées),
 * soit `noindex` (pages légales).
 */
function staticPage(
  key: RouteKey,
  seo: { title: string; description: string; crumb?: string; noindex?: boolean },
  loadComponent: NonNullable<Route['loadComponent']>,
): Route {
  const { crumb, noindex } = seo;
  return {
    path: ROUTE_PATHS[key][BUILD_LANG],
    title: seo.title,
    data: {
      routeKey: key,
      seo: {
        description: seo.description,
        ...(noindex ? { noindex: true } : {}),
        ...(crumb
          ? {
              jsonLd: ({ siteUrl, lang }) => [
                breadcrumbJsonLd([
                  { name: homeCrumb(), url: siteUrl + absolutePath('home', lang) },
                  { name: crumb, url: siteUrl + absolutePath(key, lang) },
                ]),
              ],
            }
          : {}),
      } satisfies RouteSeo,
    },
    loadComponent,
  };
}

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
 * La route parente fait tomber le rideau avant chaque changement de page et lit les coordonnées de
 * l'hôtel (GET /api/settings) : attendues par le serveur, redemandées en arrière-plan par le
 * navigateur s'il ne les a pas (à chaque changement de page, d'où `always`).
 */
export const routes: Routes = [
  {
    path: '',
    canActivateChild: [pageTransitionGuard],
    resolve: { hotel: hotelInfoResolver },
    runGuardsAndResolvers: 'always',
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
      staticPage(
        'ourHotel',
        {
          title: $localize`:@@ourHotel.pageTitle:Notre hôtel · Rysara Hôtel Dakar`,
          description: $localize`:@@ourHotel.metaDescription:L'histoire du Rysara, hôtel familial ouvert en 2015 au Plateau, ses valeurs et ses atouts.`,
          crumb: $localize`:@@ourHotel.crumb:Notre hôtel`,
        },
        () => import('./pages/our-hotel/our-hotel.component').then((m) => m.OurHotelComponent),
      ),
      {
        // Hébergements en ligne lus par le resolver (API indisponible : page 503).
        ...staticPage(
          'accommodations',
          {
            title: $localize`:@@accommodations.pageTitle:Nos hébergements · Rysara Hôtel Dakar`,
            description: $localize`:@@accommodations.metaDescription:Chambres et suites à la nuit, appartements à la semaine ou au mois, au cœur du Plateau à Dakar.`,
            crumb: $localize`:@@accommodations.crumb:Nos hébergements`,
          },
          () =>
            import('./pages/accommodations/accommodations.component').then(
              (m) => m.AccommodationsComponent,
            ),
        ),
        resolve: { accommodations: accommodationsResolver },
      },
      {
        // Hébergements et services en ligne lus par le resolver (API indisponible : page 503). Les
        // filtres et l'étape sont dans les paramètres de l'adresse, hors de l'adresse canonique.
        ...staticPage(
          'booking',
          {
            title: $localize`:@@booking.pageTitle:Réservation · Rysara Hôtel Dakar`,
            description: $localize`:@@booking.metaDescription:Réservez votre chambre ou votre appartement au Rysara Hôtel, au cœur du Plateau à Dakar.`,
            crumb: $localize`:@@booking.crumb:Réservation`,
          },
          () => import('./pages/booking/booking.component').then((m) => m.BookingComponent),
        ),
        resolve: { booking: bookingResolver },
      },
      staticPage(
        'restaurant',
        {
          title: $localize`:@@restaurant.pageTitle:Restaurant & Bar · Rysara Hôtel Dakar`,
          description: $localize`:@@restaurant.metaDescription:Petit-déjeuner, restaurant, terrasse et Bar Lounge du Rysara Hôtel, ouverts tous les jours de 7 h à 22 h 30.`,
          crumb: $localize`:@@restaurant.crumb:Restaurant & Bar`,
        },
        () => import('./pages/restaurant/restaurant.component').then((m) => m.RestaurantComponent),
      ),
      staticPage(
        'events',
        {
          title: $localize`:@@events.pageTitle:Séminaires & Événements · Rysara Hôtel Dakar`,
          description: $localize`:@@events.metaDescription:Séminaires, conférences, réceptions et événements au Rysara Hôtel : 3 salles équipées de 20 à 60 personnes.`,
          crumb: $localize`:@@events.crumb:Séminaires & Événements`,
        },
        () => import('./pages/events/events.component').then((m) => m.EventsComponent),
      ),
      {
        // Montants de la FAQ et du bandeau « Accès » lus dans l'API à chaque rendu ; si elle ne
        // répond pas, la page s'affiche sans montant (jamais de page 503 : les coordonnées restent).
        ...staticPage(
          'contact',
          {
            title: $localize`:@@contact.pageTitle:Contact · Rysara Hôtel Dakar`,
            description: $localize`:@@contact.metaDescription:Téléphone, WhatsApp, e-mail et adresse du Rysara Hôtel, au Plateau à Dakar. Questions fréquentes.`,
            crumb: $localize`:@@contact.crumb:Contact`,
          },
          () => import('./pages/contact/contact.component').then((m) => m.ContactComponent),
        ),
        resolve: { prices: extraPricesResolver },
      },
      staticPage(
        'legalNotice',
        {
          title: $localize`:@@legalNotice.pageTitle:Mentions légales · Rysara Hôtel Dakar`,
          description: $localize`:@@legalNotice.metaDescription:Mentions légales du site du Rysara Hôtel, Dakar.`,
          noindex: true,
        },
        () =>
          import('./pages/legal/legal-notice/legal-notice.component').then(
            (m) => m.LegalNoticeComponent,
          ),
      ),
      {
        // Montants des services (navette, chauffeur, lit supplémentaire) lus dans l'API ; sans elle,
        // la page s'affiche sans montant (jamais de page 503).
        ...staticPage(
          'terms',
          {
            title: $localize`:@@terms.pageTitle:Conditions générales · Rysara Hôtel Dakar`,
            description: $localize`:@@terms.metaDescription:Conditions générales de réservation du site du Rysara Hôtel, Dakar.`,
            noindex: true,
          },
          () => import('./pages/legal/terms/terms.component').then((m) => m.TermsComponent),
        ),
        resolve: { prices: extraPricesResolver },
      },
      staticPage(
        'privacyPolicy',
        {
          title: $localize`:@@privacy.pageTitle:Confidentialité · Rysara Hôtel Dakar`,
          description: $localize`:@@privacy.metaDescription:Politique de confidentialité du site du Rysara Hôtel, Dakar.`,
          noindex: true,
        },
        () =>
          import('./pages/legal/privacy-policy/privacy-policy.component').then(
            (m) => m.PrivacyPolicyComponent,
          ),
      ),
      {
        // Fiche d'un hébergement : balises de référencement posées par la page (données de l'API).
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
