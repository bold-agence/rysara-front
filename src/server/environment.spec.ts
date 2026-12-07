import { readServerEnvironment } from './environment';

describe('readServerEnvironment', () => {
  it('uses the local API and the site on port 4200 outside production', () => {
    expect(readServerEnvironment({})).toEqual({
      production: false,
      port: 4200,
      apiUrl: 'http://localhost:3000/api',
      apiInternalUrl: null,
      siteUrl: 'http://localhost:4200',
      allowedHosts: ['localhost'],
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

  it('requires API_URL and SITE_URL in production', () => {
    expect(() =>
      readServerEnvironment({ NODE_ENV: 'production', SITE_URL: 'https://example.com' }),
    ).toThrow('API_URL is required');
    expect(() =>
      readServerEnvironment({ NODE_ENV: 'production', API_URL: 'https://api.example.com/api' }),
    ).toThrow('SITE_URL is required');
  });

  it.each([
    [{ API_URL: 'not a url' }, 'API_URL must be an absolute'],
    [{ API_URL: 'ftp://api.example.com' }, 'API_URL must be an http(s) URL'],
    [{ SITE_URL: 'https://www.example.com/fr' }, 'SITE_URL must be an origin'],
    [{ SITE_URL: 'https://www.example.com/?a=1' }, 'SITE_URL must be an http(s) URL'],
    [
      { API_URL: 'https://api.example.com/api', API_INTERNAL_URL: 'http://127.0.0.1:3000/v2' },
      'API_INTERNAL_URL must have the same path',
    ],
    [{ PORT: '70000' }, 'PORT must be an integer'],
    [{ PORT: 'abc' }, 'PORT must be an integer'],
  ])('rejects %o', (variables, message) => {
    expect(() => readServerEnvironment(variables)).toThrow(message);
  });
});
