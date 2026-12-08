import { EnvironmentError, readServerEnvironment } from './environment';

/** Environnement complet et valide (valeurs fictives), modifié par chaque test. */
const VALID = {
  NODE_ENV: 'development',
  PORT: '4200',
  API_URL: 'http://api.example.com/api',
  SITE_URL: 'http://www.example.com',
} as const;

/** Erreurs signalées pour `env`, ou [] si l'environnement est accepté. */
function problemsOf(env: Record<string, string | undefined>): readonly string[] {
  try {
    readServerEnvironment(env);
    return [];
  } catch (error) {
    expect(error).toBeInstanceOf(EnvironmentError);
    return (error as EnvironmentError).problems;
  }
}

describe('readServerEnvironment', () => {
  it('reads a development environment and accepts localhost as host', () => {
    expect(readServerEnvironment(VALID)).toEqual({
      production: false,
      port: 4200,
      apiUrl: 'http://api.example.com/api',
      apiInternalUrl: null,
      siteUrl: 'http://www.example.com',
      allowedHosts: ['www.example.com', 'localhost'],
    });
  });

  it('reads and normalises the production variables', () => {
    const env = readServerEnvironment({
      NODE_ENV: 'production',
      PORT: '8080',
      API_URL: 'https://api.example.com/api/',
      API_INTERNAL_URL: 'http://127.0.0.1:3000/api',
      SITE_URL: 'https://www.example.com/',
      ALLOWED_HOSTS: ' Example.com, preview.example.com ,',
    });
    expect(env).toEqual({
      production: true,
      port: 8080,
      apiUrl: 'https://api.example.com/api',
      apiInternalUrl: 'http://127.0.0.1:3000/api',
      siteUrl: 'https://www.example.com',
      allowedHosts: ['example.com', 'preview.example.com', 'www.example.com'],
    });
  });

  it('has no default value: every missing variable is listed at once', () => {
    expect(problemsOf({})).toEqual([
      'NODE_ENV is required',
      'PORT is required',
      'API_URL is required',
      'SITE_URL is required',
    ]);
    expect(problemsOf({ ...VALID, PORT: '  ', API_URL: undefined })).toEqual([
      'PORT is required',
      'API_URL is required',
    ]);
  });

  it.each(['NODE_ENV', 'PORT', 'API_URL', 'SITE_URL'])('requires %s in every mode', (name) => {
    expect(problemsOf({ ...VALID, [name]: undefined })).toEqual([`${name} is required`]);
    expect(problemsOf({ ...VALID, NODE_ENV: 'production', [name]: undefined })).toContain(
      `${name} is required`,
    );
  });

  it('lists missing and invalid variables together, with how to fix them', () => {
    const run = () =>
      readServerEnvironment({ NODE_ENV: 'staging', PORT: 'abc', SITE_URL: 'https://x.example/fr' });
    expect(run).toThrow(EnvironmentError);
    expect(run).toThrow(
      'Invalid environment: NODE_ENV must be one of: development, production; ' +
        'PORT must be an integer between 1 and 65535; API_URL is required; ' +
        'SITE_URL must be an origin without path (https://example.com). ' +
        'Copy .env.example to .env and fill it in',
    );
  });

  it.each([
    [{ API_URL: 'not a url' }, 'API_URL must be an absolute http(s) URL'],
    [
      { API_URL: 'ftp://api.example.com' },
      'API_URL must be an http(s) URL without query or fragment',
    ],
    [
      { SITE_URL: 'https://www.example.com/fr' },
      'SITE_URL must be an origin without path (https://example.com)',
    ],
    [
      { SITE_URL: 'https://www.example.com/?a=1' },
      'SITE_URL must be an http(s) URL without query or fragment',
    ],
    [
      { API_INTERNAL_URL: 'http://127.0.0.1:3000/v2' },
      'API_INTERNAL_URL must have the same path as API_URL (only the origin may differ)',
    ],
    [{ PORT: '70000' }, 'PORT must be an integer between 1 and 65535'],
    [{ PORT: 'abc' }, 'PORT must be an integer between 1 and 65535'],
    [{ NODE_ENV: 'test' }, 'NODE_ENV must be one of: development, production'],
  ])('rejects %o', (variables, message) => {
    expect(problemsOf({ ...VALID, ...variables })).toEqual([message]);
  });
});
