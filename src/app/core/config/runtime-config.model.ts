/**
 * Configuration lue au démarrage du serveur Node (variables d'environnement), sans reconstruire le
 * site. Le navigateur en reçoit la partie publique par GET /config.json.
 */
export interface RuntimeConfig {
  /** Adresse publique de l'API, appelée par le navigateur (`https://api.exemple/api`). */
  readonly apiUrl: string;
  /** Adresse publique du site, sans barre finale : adresses canoniques, hreflang, sitemap. */
  readonly siteUrl: string;
}

/** Configuration du rendu serveur : la même, plus l'adresse de l'API vue depuis le serveur. */
export interface ServerRuntimeConfig extends RuntimeConfig {
  /** Adresse appelée par le serveur : API_INTERNAL_URL si elle est fournie, sinon API_URL. */
  readonly apiServerUrl: string;
}

/** Vrai si `value` a la forme de /config.json (lecture prudente d'une réponse réseau). */
export function isRuntimeConfig(value: unknown): value is RuntimeConfig {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const { apiUrl, siteUrl } = value as Record<string, unknown>;
  return typeof apiUrl === 'string' && apiUrl !== '' && typeof siteUrl === 'string';
}
