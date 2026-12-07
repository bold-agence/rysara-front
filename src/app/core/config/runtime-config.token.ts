import { InjectionToken } from '@angular/core';
import { ServerRuntimeConfig } from './runtime-config.model';

/**
 * Configuration du rendu serveur, fournie seulement par app.config.server.ts (lue dans les variables
 * d'environnement au démarrage). Absente dans le navigateur, qui lit /config.json.
 */
export const SERVER_RUNTIME_CONFIG = new InjectionToken<ServerRuntimeConfig>(
  'SERVER_RUNTIME_CONFIG',
);

/** Adresse de la configuration publique, servie par server.ts. */
export const RUNTIME_CONFIG_PATH = '/config.json';
