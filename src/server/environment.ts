/**
 * Variables d'environnement du serveur Node, lues une fois au démarrage (seul endroit, avec
 * server.ts, où `process.env` est lu). Changer une valeur = redémarrer le serveur, sans reconstruire
 * le site. Liste commentée : .env.example.
 *
 * En production (NODE_ENV=production), API_URL et SITE_URL sont obligatoires ; ailleurs, des valeurs
 * de développement sont prises par défaut (API et site en local).
 */

export interface ServerEnvironment {
  readonly production: boolean;
  /** Port d'écoute du serveur. */
  readonly port: number;
  /** Adresse publique de l'API (navigateur), sans barre finale. */
  readonly apiUrl: string;
  /** Adresse de l'API vue depuis le serveur (même chemin que API_URL), ou null. */
  readonly apiInternalUrl: string | null;
  /** Adresse publique du site, sans barre finale. */
  readonly siteUrl: string;
  /** Noms d'hôte acceptés dans l'en-tête Host (protection SSRF d'Angular). */
  readonly allowedHosts: readonly string[];
}

/** Valeurs par défaut hors production : l'API locale et le site sur le port 4200 (CORS de l'API). */
export const DEVELOPMENT_DEFAULTS = {
  API_URL: 'http://localhost:3000/api',
  SITE_URL: 'http://localhost:4200',
  PORT: '4200',
} as const;

type Env = Readonly<Record<string, string | undefined>>;

export function readServerEnvironment(env: Env): ServerEnvironment {
  const production = env['NODE_ENV'] === 'production';
  const value = (name: keyof typeof DEVELOPMENT_DEFAULTS): string => {
    const raw = env[name]?.trim();
    if (raw) {
      return raw;
    }
    if (production && name !== 'PORT') {
      throw new Error(`${name} is required when NODE_ENV=production`);
    }
    return DEVELOPMENT_DEFAULTS[name];
  };

  const apiUrl = parseHttpUrl('API_URL', value('API_URL'));
  const siteUrl = parseHttpUrl('SITE_URL', value('SITE_URL'));
  if (siteUrl.pathname !== '/') {
    throw new Error('SITE_URL must be an origin without path (https://example.com)');
  }
  const internal = env['API_INTERNAL_URL']?.trim();
  const apiInternalUrl = internal ? parseHttpUrl('API_INTERNAL_URL', internal) : null;
  if (apiInternalUrl && trimSlash(apiInternalUrl.pathname) !== trimSlash(apiUrl.pathname)) {
    // Le transfer cache d'Angular ne fait correspondre que les origines (HTTP_TRANSFER_CACHE_ORIGIN_MAP).
    throw new Error(
      'API_INTERNAL_URL must have the same path as API_URL (only the origin may differ)',
    );
  }

  const port = Number(value('PORT'));
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }

  const allowedHosts = new Set(
    (env['ALLOWED_HOSTS'] ?? '')
      .split(',')
      .map((host) => host.trim().toLowerCase())
      .filter(Boolean),
  );
  allowedHosts.add(siteUrl.hostname);
  if (!production) {
    allowedHosts.add('localhost');
  }

  return {
    production,
    port,
    apiUrl: withoutTrailingSlash(apiUrl),
    apiInternalUrl: apiInternalUrl ? withoutTrailingSlash(apiInternalUrl) : null,
    siteUrl: siteUrl.origin,
    allowedHosts: [...allowedHosts],
  };
}

function parseHttpUrl(name: string, raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`${name} must be an absolute http(s) URL`);
  }
  if ((url.protocol !== 'http:' && url.protocol !== 'https:') || url.search || url.hash) {
    throw new Error(`${name} must be an http(s) URL without query or fragment`);
  }
  return url;
}

function trimSlash(path: string): string {
  return path.replace(/\/+$/, '');
}

function withoutTrailingSlash(url: URL): string {
  return url.origin + trimSlash(url.pathname);
}

/** Lues au chargement du module, c'est-à-dire au démarrage du serveur. */
export const serverEnvironment: ServerEnvironment = readServerEnvironment(process.env);
