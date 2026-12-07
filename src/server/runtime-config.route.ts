import type { RequestHandler } from 'express';
import type { RuntimeConfig } from '../app/core/config/runtime-config.model';
import { NO_CACHE } from './cache-headers';
import type { ServerEnvironment } from './environment';

/**
 * GET /config.json : la partie publique de la configuration, lue par le navigateur au premier
 * appel à l'API. Rien de secret : les mêmes adresses sont visibles dans les requêtes du navigateur.
 */
export function runtimeConfigRoute(env: ServerEnvironment): RequestHandler {
  const config: RuntimeConfig = { apiUrl: env.apiUrl, siteUrl: env.siteUrl };
  return (_request, response) => {
    response.setHeader('Cache-Control', NO_CACHE);
    response.json(config);
  };
}
