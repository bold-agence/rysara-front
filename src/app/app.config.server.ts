import { ApplicationConfig, Provider, mergeApplicationConfig } from '@angular/core';
import { HTTP_TRANSFER_CACHE_ORIGIN_MAP, HttpBackend } from '@angular/common/http';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { serverEnvironment } from '../server/server-environment';
import { SITE_URL_PLACEHOLDER } from '../server/site-url';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';
import { ServerRuntimeConfig } from './core/config/runtime-config.model';
import { SERVER_RUNTIME_CONFIG } from './core/config/runtime-config.token';
import { SERVER_API_CACHE, ServerApiCache } from './core/http/server-api-cache';
import { ServerApiBackend } from './core/http/server-api.backend';

/**
 * Configuration lue au démarrage du serveur (variables d'environnement). L'adresse du site est un
 * marqueur, remplacé par SITE_URL dans chaque page envoyée par server.ts : les pages pré-rendues à la
 * construction restent justes quel que soit le domaine (src/server/site-url.ts).
 */
const runtimeConfig: ServerRuntimeConfig = {
  apiUrl: serverEnvironment.apiUrl,
  siteUrl: SITE_URL_PLACEHOLDER,
  apiServerUrl: serverEnvironment.apiInternalUrl ?? serverEnvironment.apiUrl,
};

/** Un seul cache pour tout le processus : il survit d'un rendu à l'autre. */
const serverApiCache = new ServerApiCache();

/**
 * Le serveur appelle l'API par son adresse interne, le navigateur par son adresse publique : le
 * transfer cache doit savoir que ce sont les mêmes réponses.
 */
function transferCacheOriginMap(): Provider[] {
  const internal = new URL(runtimeConfig.apiServerUrl).origin;
  const publicOrigin = new URL(runtimeConfig.apiUrl).origin;
  return internal === publicOrigin
    ? []
    : [{ provide: HTTP_TRANSFER_CACHE_ORIGIN_MAP, useValue: { [internal]: publicOrigin } }];
}

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    { provide: SERVER_RUNTIME_CONFIG, useValue: runtimeConfig },
    { provide: SERVER_API_CACHE, useValue: serverApiCache },
    // Sous le transfer cache : délai maximal et cache de 60 s des appels à l'API.
    { provide: HttpBackend, useClass: ServerApiBackend },
    ...transferCacheOriginMap(),
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
