import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { LocationStrategy, TrailingSlashPathLocationStrategy } from '@angular/common';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideRouter, withRouterConfig } from '@angular/router';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { routes } from './app.routes';
import { apiBaseUrlInterceptor } from './core/http/api-base-url.interceptor';
import { apiErrorInterceptor } from './core/http/api-error.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      // Un clic vers l'adresse affichée (ancre de la même page) est traité : défilement vers l'ancre.
      withRouterConfig({ onSameUrlNavigation: 'reload' }),
    ),
    // fetch dans le navigateur comme sur le serveur. Ordre : l'erreur en premier (elle couvre tout),
    // puis l'adresse de l'API.
    provideHttpClient(withFetch(), withInterceptors([apiErrorInterceptor, apiBaseUrlInterceptor])),
    // Transfer cache (activé par défaut) : les réponses GET lues par le serveur sont placées dans la
    // page et ne sont pas redemandées par le navigateur pendant l'hydratation.
    provideClientHydration(withEventReplay()),
    // Adresses toujours terminées par « / », comme celles du template.
    { provide: LocationStrategy, useClass: TrailingSlashPathLocationStrategy },
  ],
};
