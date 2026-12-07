import type { ServerEnvironment } from './environment';
import { CSP_NONCE_PLACEHOLDER, contentSecurityPolicy, injectNonce } from './security-headers';

const env: ServerEnvironment = {
  production: false,
  port: 4200,
  apiUrl: 'https://api.example.com/api',
  apiInternalUrl: null,
  siteUrl: 'http://localhost:4200',
  allowedHosts: ['localhost'],
};

function directives(policy: string): Map<string, string> {
  return new Map(
    policy.split('; ').map((directive) => {
      const [name, ...values] = directive.split(' ');
      return [name, values.join(' ')];
    }),
  );
}

describe('content security policy', () => {
  it('allows only the site, the nonce of the request and the API', () => {
    const policy = directives(contentSecurityPolicy('abc123', env));
    expect(policy.get('default-src')).toBe("'self'");
    expect(policy.get('script-src')).toBe("'self' 'nonce-abc123'");
    expect(policy.get('style-src-elem')).toBe("'self' 'nonce-abc123'");
    expect(policy.get('connect-src')).toBe("'self' https://api.example.com");
    expect(policy.get('object-src')).toBe("'none'");
    expect(policy.get('frame-ancestors')).toBe("'none'");
    expect(policy.has('upgrade-insecure-requests')).toBe(false);
    expect(policy.get('script-src')).not.toContain('unsafe');
  });

  it('upgrades insecure requests in production', () => {
    const policy = directives(contentSecurityPolicy('abc123', { ...env, production: true }));
    expect(policy.has('upgrade-insecure-requests')).toBe(true);
  });

  it('puts the nonce of the request everywhere the page has the placeholder', () => {
    const html = `<style nonce="${CSP_NONCE_PLACEHOLDER}"></style><script nonce="${CSP_NONCE_PLACEHOLDER}"></script>`;
    expect(injectNonce(html, 'n0nce')).toBe(
      '<style nonce="n0nce"></style><script nonce="n0nce"></script>',
    );
  });
});
