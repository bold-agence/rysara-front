import { SITE_URL_PLACEHOLDER, injectSiteUrl } from './site-url';

describe('injectSiteUrl', () => {
  it('replaces every occurrence of the placeholder origin', () => {
    const html =
      `<link rel="canonical" href="${SITE_URL_PLACEHOLDER}/notre-hotel/">` +
      `<link rel="alternate" hreflang="en" href="${SITE_URL_PLACEHOLDER}/en/our-hotel/">` +
      `<script type="application/ld+json">{"url":"${SITE_URL_PLACEHOLDER}/"}</script>`;

    const result = injectSiteUrl(html, 'https://www.example.com');

    expect(result).not.toContain(SITE_URL_PLACEHOLDER);
    expect(result).toContain('href="https://www.example.com/notre-hotel/"');
    expect(result).toContain('href="https://www.example.com/en/our-hotel/"');
    expect(result).toContain('{"url":"https://www.example.com/"}');
  });

  it('leaves a page without the placeholder unchanged', () => {
    const html = '<p>https://www.example.com/</p>';
    expect(injectSiteUrl(html, 'https://other.example.com')).toBe(html);
  });

  it('uses a reserved domain that cannot point to a real site', () => {
    expect(new URL(SITE_URL_PLACEHOLDER).hostname.endsWith('.invalid')).toBe(true);
  });
});
