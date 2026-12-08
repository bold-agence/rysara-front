/**
 * Variables d'environnement du serveur Node : règles de lecture et de validation (fonction pure,
 * testée). Le chargement au démarrage (fichier .env, arrêt du serveur en cas d'erreur) est dans
 * server-environment.ts. Changer une valeur = redémarrer le serveur, sans reconstruire le site.
 * Liste commentée : .env.example.
 *
 * Aucune valeur par défaut : NODE_ENV, PORT, API_URL et SITE_URL sont obligatoires dans tous les
 * modes ; API_INTERNAL_URL et ALLOWED_HOSTS sont facultatives.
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

/** Valeurs acceptées pour NODE_ENV. */
export const NODE_ENVS = ['development', 'production'] as const;

/** Variables sans lesquelles le serveur refuse de démarrer. */
export const REQUIRED_VARIABLES = ['NODE_ENV', 'PORT', 'API_URL', 'SITE_URL'] as const;

/** Environnement invalide : `problems` liste toutes les erreurs trouvées, pas seulement la première. */
export class EnvironmentError extends Error {
  constructor(readonly problems: readonly string[]) {
    super(
      `Invalid environment: ${problems.join('; ')}. ` +
        'Copy .env.example to .env and fill it in (a variable set in the shell overrides .env).',
    );
    this.name = 'EnvironmentError';
  }
}

type Env = Readonly<Record<string, string | undefined>>;

export function readServerEnvironment(env: Env): ServerEnvironment {
  const problems: string[] = [];
  const required = (name: (typeof REQUIRED_VARIABLES)[number]): string | null => {
    const raw = env[name]?.trim();
    if (!raw) {
      problems.push(`${name} is required`);
      return null;
    }
    return raw;
  };
  const check = <T>(read: () => T): T | null => {
    try {
      return read();
    } catch (error) {
      problems.push((error as Error).message);
      return null;
    }
  };

  const nodeEnv = required('NODE_ENV');
  if (nodeEnv !== null && !(NODE_ENVS as readonly string[]).includes(nodeEnv)) {
    problems.push(`NODE_ENV must be one of: ${NODE_ENVS.join(', ')}`);
  }
  const production = nodeEnv === 'production';

  const rawPort = required('PORT');
  const port = rawPort === null ? null : Number(rawPort);
  if (port !== null && (!Number.isInteger(port) || port < 1 || port > 65535)) {
    problems.push('PORT must be an integer between 1 and 65535');
  }

  const rawApiUrl = required('API_URL');
  const apiUrl = rawApiUrl === null ? null : check(() => parseHttpUrl('API_URL', rawApiUrl));

  const rawSiteUrl = required('SITE_URL');
  const siteUrl = rawSiteUrl === null ? null : check(() => parseHttpUrl('SITE_URL', rawSiteUrl));
  if (siteUrl && siteUrl.pathname !== '/') {
    problems.push('SITE_URL must be an origin without path (https://example.com)');
  }

  const internal = env['API_INTERNAL_URL']?.trim();
  const apiInternalUrl = internal ? check(() => parseHttpUrl('API_INTERNAL_URL', internal)) : null;
  if (
    apiInternalUrl &&
    apiUrl &&
    trimSlash(apiInternalUrl.pathname) !== trimSlash(apiUrl.pathname)
  ) {
    // Le transfer cache d'Angular ne fait correspondre que les origines (HTTP_TRANSFER_CACHE_ORIGIN_MAP).
    problems.push(
      'API_INTERNAL_URL must have the same path as API_URL (only the origin may differ)',
    );
  }

  if (problems.length || port === null || !apiUrl || !siteUrl) {
    throw new EnvironmentError(problems);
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
