import { DOCUMENT } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SERVER_RUNTIME_CONFIG } from '../config/runtime-config.token';
import { CURRENT_LANG } from '../i18n/current-lang';
import { Lang } from '../i18n/route-paths';
import { SeoService, absoluteImageUrl } from './seo.service';
import { breadcrumbJsonLd } from './structured-data';

const SITE = 'https://www.example.com';
const serverConfig = { apiUrl: 'https://api.example.com/api', siteUrl: SITE, apiServerUrl: '' };

function setUp(lang: Lang, providers: unknown[] = []) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: CURRENT_LANG, useValue: lang },
      ...(providers as never[]),
    ],
  });
  return { seo: TestBed.inject(SeoService), head: TestBed.inject(DOCUMENT).head };
}

const attr = (head: HTMLElement, selector: string, name: string) =>
  head.querySelector(selector)?.getAttribute(name) ?? null;

describe('SeoService', () => {
  afterEach(() => {
    const head = TestBed.inject(DOCUMENT).head;
    head
      .querySelectorAll('meta, link[rel], #ry-structured-data')
      .forEach((element) => element.remove());
  });

  it('writes the title, description, Open Graph and the links between languages', () => {
    const { seo, head } = setUp('en', [{ provide: SERVER_RUNTIME_CONFIG, useValue: serverConfig }]);
    seo.update({
      title: 'Our hotel · Test',
      description: 'A test description',
      page: { key: 'ourHotel' },
    });

    expect(TestBed.inject(DOCUMENT).title).toBe('Our hotel · Test');
    expect(attr(head, 'meta[name="description"]', 'content')).toBe('A test description');
    expect(head.querySelector('meta[name="robots"]')).toBeNull();
    expect(attr(head, 'link[rel="canonical"]', 'href')).toBe(`${SITE}/en/our-hotel/`);
    expect(attr(head, 'link[hreflang="fr"]', 'href')).toBe(`${SITE}/notre-hotel/`);
    expect(attr(head, 'link[hreflang="en"]', 'href')).toBe(`${SITE}/en/our-hotel/`);
    expect(attr(head, 'link[hreflang="x-default"]', 'href')).toBe(`${SITE}/notre-hotel/`);
    expect(attr(head, 'meta[property="og:url"]', 'content')).toBe(`${SITE}/en/our-hotel/`);
    expect(attr(head, 'meta[property="og:locale"]', 'content')).toBe('en_GB');
    expect(attr(head, 'meta[property="og:locale:alternate"]', 'content')).toBe('fr_FR');
    expect(attr(head, 'meta[property="og:image"]', 'content')).toBe(`${SITE}/assets/facade.webp`);
    expect(head.querySelector('#ry-structured-data')).toBeNull();
  });

  it('fills the page parameters and the structured data', () => {
    const { seo, head } = setUp('fr', [{ provide: SERVER_RUNTIME_CONFIG, useValue: serverConfig }]);
    seo.update({
      title: 'Studio Test',
      description: 'Un studio',
      page: { key: 'accommodationDetail', params: { slug: 'studio-test' } },
      image: '/assets/accommodations/studio-test.webp',
      imageAlt: 'Salon du studio',
      jsonLd: ({ siteUrl }) => [breadcrumbJsonLd([{ name: 'Accueil', url: `${siteUrl}/` }])],
    });

    expect(attr(head, 'link[rel="canonical"]', 'href')).toBe(`${SITE}/accommodation/studio-test/`);
    expect(attr(head, 'meta[property="og:image"]', 'content')).toBe(
      `${SITE}/assets/accommodations/studio-test.webp`,
    );
    expect(attr(head, 'meta[property="og:image:alt"]', 'content')).toBe('Salon du studio');
    const script = head.querySelector('#ry-structured-data');
    expect(script?.getAttribute('type')).toBe('application/ld+json');
    expect(JSON.parse(script?.textContent ?? '')).toMatchObject({ '@type': 'BreadcrumbList' });
  });

  it('marks a page noindex and removes the links of the previous page', () => {
    const { seo, head } = setUp('fr', [{ provide: SERVER_RUNTIME_CONFIG, useValue: serverConfig }]);
    seo.update({ title: 'Accueil', description: 'x', page: { key: 'home' }, jsonLd: () => [{}] });
    seo.update({ title: 'Page introuvable', description: 'y', page: null, noindex: true });
    expect(attr(head, 'meta[property="og:image:alt"]', 'content')).toBeNull();

    expect(attr(head, 'meta[name="robots"]', 'content')).toBe('noindex');
    expect(head.querySelector('link[rel="canonical"]')).toBeNull();
    expect(head.querySelectorAll('link[rel="alternate"]')).toHaveLength(0);
    expect(head.querySelector('meta[property="og:url"]')).toBeNull();
    expect(head.querySelector('#ry-structured-data')).toBeNull();
  });

  it('waits for /config.json in the browser, and keeps only the latest page', async () => {
    const { seo, head } = setUp('fr');
    seo.update({ title: 'Accueil', description: 'x', page: { key: 'home' } });
    seo.update({ title: 'Contact', description: 'y', page: { key: 'contact' } });
    expect(head.querySelector('link[rel="canonical"]')).toBeNull();

    TestBed.inject(HttpTestingController)
      .expectOne('/config.json')
      .flush({ apiUrl: 'https://api.example.com/api', siteUrl: SITE });
    await new Promise((resolve) => setTimeout(resolve));

    expect(attr(head, 'link[rel="canonical"]', 'href')).toBe(`${SITE}/contact/`);
    expect(head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
  });
});

describe('absoluteImageUrl', () => {
  it('puts a site path after SITE_URL, encoded, and keeps a full address', () => {
    expect(absoluteImageUrl(SITE, '/assets/g/r1.webp')).toBe(`${SITE}/assets/g/r1.webp`);
    expect(absoluteImageUrl(SITE, '/assets/photo été.webp')).toBe(
      `${SITE}/assets/photo%20%C3%A9t%C3%A9.webp`,
    );
    expect(absoluteImageUrl(SITE, 'assets/x.webp')).toBe(`${SITE}/assets/x.webp`);
    expect(absoluteImageUrl(SITE, 'https://cdn.example.com/x.webp')).toBe(
      'https://cdn.example.com/x.webp',
    );
  });
});
