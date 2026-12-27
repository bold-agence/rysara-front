import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AccommodationCatalogService } from '../../core/data/accommodation/accommodation-catalog.service';
import { Accommodation } from '../../core/data/accommodation/accommodation.model';
import { IconService } from '../../core/data/icon/icon.service';
import { SeoService } from '../../core/seo/seo.service';
import { PageSeo } from '../../core/seo/seo.model';
import { HotelInfo } from '../../core/data/settings/hotel-info';
import { testRoom, testStudio } from '../../testing/accommodations';
import { TEST_HOTEL_INFO, provideHotelInfo } from '../../testing/hotel-info';
import { AccommodationDetailComponent } from './accommodation-detail.component';

const ICONS = [
  { code: 'wifi', label: 'Wi-Fi', svg: '<path d="M1 1h2"/><circle cx="12" cy="20" r="1"/>' },
  { code: 'star', label: 'Étoile', svg: '<path d="M12 2l3 7"/>' },
  { code: 'unsafe', label: 'Script', svg: '<script>alert(1)</script>' },
];

function render(
  accommodation: Accommodation,
  online = of([accommodation, testStudio()]),
  hotel: HotelInfo | null = TEST_HOTEL_INFO,
) {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  // jsdom n'a pas ResizeObserver (carrousel « Nos autres hébergements »).
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = vi.fn();
      disconnect = vi.fn();
    },
  );
  const seo = { update: vi.fn<(data: PageSeo) => void>() };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { data: of({ accommodation }) } },
      { provide: AccommodationCatalogService, useValue: { online: () => online } },
      { provide: IconService, useValue: { list: () => of(ICONS) } },
      { provide: SeoService, useValue: seo },
      provideHotelInfo(hotel),
    ],
  });
  const fixture = TestBed.createComponent(AccommodationDetailComponent);
  fixture.detectChanges();
  return { page: fixture.nativeElement as HTMLElement, seo };
}

const texts = (root: HTMLElement, selector: string) =>
  Array.from(root.querySelectorAll(selector)).map((node) => node.textContent?.trim());

describe('AccommodationDetailComponent', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows a room: banner photo, price per night, specs, no package grid', () => {
    const { page } = render(testRoom({ maxChildren: 1 }));
    expect(page.querySelector('.hero img')?.getAttribute('src')).toContain('test-1.webp');
    expect(page.querySelector('.room-card__price')?.textContent).toBe('132 500 FCFA/ nuit*');
    expect(texts(page, '.specs dd')).toEqual([
      '20 m²',
      'Lit King size',
      '2 adultes et 1 enfant',
      'Le jardin',
    ]);
    expect(page.querySelector('.rates')).toBeNull();
    expect(page.querySelector('.room-card__btn')?.getAttribute('href')).toBe(
      '/reservation?room=chambre-test',
    );
    expect(page.querySelectorAll('.crumbs a')[1].getAttribute('href')).toBe(
      '/nos-hebergements#chambres',
    );
  });

  it('shows a studio: cover banner, the 4 packages and their unit', () => {
    const { page } = render(testStudio());
    expect(page.querySelector('.hero img')?.getAttribute('src')).toContain('test-cover.webp');
    expect(texts(page, '.rates td')).toEqual(['540 000', '1 000 000', '1 410 000', '1 600 000']);
    expect(page.querySelector('.room-card__unit')?.textContent).toBe('Tarifs en FCFA');
    expect(texts(page, '.specs dt')[1]).toBe('Chambres');
    expect(texts(page, '.specs dd')[1]).toBe('2 chambres');
  });

  it('lays out the gallery with the API alternative text, or the name and number', () => {
    const { page } = render(testRoom());
    const images = page.querySelectorAll('.rg__item img');
    expect(Array.from(images).map((image) => image.getAttribute('alt'))).toEqual([
      'Photo 1',
      'Chambre Test, photo 2',
    ]);
    expect(page.querySelector('.rg__item')?.classList.contains('rg__item--big')).toBe(true);
  });

  it('draws the amenity icons, with the star for a missing or unsafe one', () => {
    const { page } = render(
      testRoom({
        amenities: [
          { label: { fr: 'Wi-Fi gratuit', en: 'Free Wi-Fi' }, icon: 'wifi' },
          { label: { fr: 'Sans icône', en: 'No icon' }, icon: null },
          { label: { fr: 'Dangereuse', en: 'Unsafe' }, icon: 'unsafe' },
        ],
      }),
    );
    const icons = page.querySelectorAll('.equip__ico');
    expect(icons[0].querySelector('path')?.getAttribute('d')).toBe('M1 1h2');
    expect(icons[0].querySelector('circle')?.getAttribute('r')).toBe('1');
    expect(icons[1].querySelector('path')?.getAttribute('d')).toBe('M12 2l3 7');
    expect(icons[2].querySelector('path')?.getAttribute('d')).toBe('M12 2l3 7');
    expect(page.querySelector('.equip script')).toBeNull();
  });

  it('shows the other online accommodations, and nothing when the list fails', () => {
    expect(render(testRoom()).page.querySelectorAll('.others a.card').length).toBe(1);
    TestBed.resetTestingModule();
    const failed = render(
      testRoom(),
      throwError(() => new Error('offline')),
    ).page;
    expect(failed.querySelector('.others')).toBeNull();
  });

  it('sets the title, the sharing photo and the breadcrumb list', () => {
    const { seo } = render(testRoom());
    const data = seo.update.mock.calls[0][0];
    expect(data.title).toBe('Chambre Test · Rysara Hôtel Dakar');
    expect(data.description).toBe('Intro de la chambre.');
    expect(data.page).toEqual({ key: 'accommodationDetail', params: { slug: 'chambre-test' } });
    expect(data.image).toBe('/assets/g/test-1.webp');
    expect(data.imageAlt).toBe('Photo 1');
    const [breadcrumb] = data.jsonLd!({
      siteUrl: 'https://www.example.com',
      lang: 'fr',
      hotel: null,
    }) as {
      itemListElement: { name: string; item: string }[];
    }[];
    expect(breadcrumb.itemListElement.map((item) => item.item)).toEqual([
      'https://www.example.com/',
      'https://www.example.com/nos-hebergements/',
      'https://www.example.com/accommodation/chambre-test/',
    ]);
  });

  it('« Une question ? » with the API phone, nothing about it without', () => {
    let { page } = render(testRoom());
    let note = page.querySelector('.room-card__note')!;
    expect(note.querySelector('a[href="tel:+221301234567"]')!.textContent).toBe(
      TEST_HOTEL_INFO.phone.display,
    );
    expect(note.textContent).toContain('Une question ?');
    TestBed.resetTestingModule();
    ({ page } = render(testRoom(), undefined, null));
    note = page.querySelector('.room-card__note')!;
    expect(note.querySelector('a')).toBeNull();
    expect(note.textContent!.trim()).toBe('* Prix estimatif, variable selon les saisons.');
  });
});
