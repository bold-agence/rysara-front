import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Location } from '@angular/common';
import { Router, provideRouter } from '@angular/router';
import { CURRENT_LANG } from './current-lang';
import { LocalizedRouteService } from './localized-route.service';
import { Lang } from './route-paths';

@Component({ template: '' })
class EmptyPage {}

function setup(lang: Lang, address?: string) {
  TestBed.configureTestingModule({
    providers: [
      { provide: CURRENT_LANG, useValue: lang },
      ...(address ? [{ provide: Location, useValue: { path: () => address } }] : []),
      provideRouter([
        { path: '', pathMatch: 'full', component: EmptyPage, data: { routeKey: 'home' } },
        {
          path: lang === 'fr' ? 'notre-hotel' : 'our-hotel',
          component: EmptyPage,
          data: { routeKey: 'ourHotel' },
        },
        {
          path: 'accommodation/:slug',
          component: EmptyPage,
          data: { routeKey: 'accommodationDetail' },
        },
        { path: '**', component: EmptyPage },
      ]),
    ],
  });
  return { service: TestBed.inject(LocalizedRouteService), router: TestBed.inject(Router) };
}

describe('LocalizedRouteService', () => {
  it('links the current French page to its English address', async () => {
    const { service, router } = setup('fr');
    await router.navigateByUrl('/notre-hotel');
    expect(service.page()).toEqual({ key: 'ourHotel', params: {} });
    expect(service.languageLinks()).toEqual([
      { lang: 'fr', href: '/notre-hotel/', current: true },
      { lang: 'en', href: '/en/our-hotel/', current: false },
    ]);
  });

  it('keeps route parameters in both languages', async () => {
    const { service, router } = setup('en');
    await router.navigateByUrl('/accommodation/studio-romy');
    expect(service.languageLinks()).toEqual([
      { lang: 'fr', href: '/accommodation/studio-romy/', current: false },
      { lang: 'en', href: '/en/accommodation/studio-romy/', current: true },
    ]);
  });

  it('sends an unknown address to the home page of each language', async () => {
    const { service, router } = setup('fr');
    await router.navigateByUrl('/does-not-exist');
    expect(service.page().key).toBeNull();
    expect(service.languageLinks().map((link) => link.href)).toEqual(['/', '/en/']);
  });

  it('reads the page from the address before the first navigation ends', () => {
    const { service, router } = setup('fr', '/notre-hotel/#histoire');
    expect(router.navigated).toBe(false);
    expect(service.languageLinks().map((link) => link.href)).toEqual([
      '/notre-hotel/',
      '/en/our-hotel/',
    ]);
  });
});
