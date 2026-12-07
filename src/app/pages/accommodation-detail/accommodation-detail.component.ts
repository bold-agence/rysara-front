import { DecimalPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { Accommodation } from '../../core/data/accommodation/accommodation.model';
import { CURRENT_LANG } from '../../core/i18n/current-lang';
import { absolutePath } from '../../core/i18n/route-paths';
import { SeoService } from '../../core/seo/seo.service';
import { breadcrumbJsonLd } from '../../core/seo/structured-data';
import { LocalizedPipe } from '../../shared/pipes/localized.pipe';
import { RoutePathPipe } from '../../shared/pipes/route-path.pipe';

/**
 * Fiche d'hébergement PROVISOIRE : elle sert à vérifier la couche API (appel par le serveur, transfer
 * cache, cache serveur, appel par le navigateur), la 404 d'un hébergement inconnu ou masqué, la
 * page 503 et le référencement (fil d'Ariane). Elle sera remplacée par la vraie fiche.
 */
@Component({
  selector: 'ry-accommodation-detail',
  imports: [RouterLink, RoutePathPipe, LocalizedPipe, DecimalPipe],
  templateUrl: './accommodation-detail.component.html',
  styleUrl: './accommodation-detail.component.css',
})
export class AccommodationDetailComponent {
  private readonly lang = inject(CURRENT_LANG);
  private readonly seo = inject(SeoService);

  protected readonly accommodation = toSignal(
    inject(ActivatedRoute).data.pipe(map((data) => data['accommodation'] as Accommodation)),
    { requireSync: true },
  );

  constructor() {
    inject(ActivatedRoute)
      .data.pipe(takeUntilDestroyed())
      .subscribe((data) => this.updateSeo(data['accommodation'] as Accommodation));
  }

  private updateSeo(accommodation: Accommodation): void {
    const lang = this.lang;
    const name = accommodation.name[lang];
    const slug = accommodation.slug;
    this.seo.update({
      title: $localize`:@@accommodation.pageTitle:${name}:name: · Rysara Hôtel Dakar`,
      description: accommodation.intro[lang],
      page: { key: 'accommodationDetail', params: { slug } },
      image: accommodation.cover?.path,
      jsonLd: ({ siteUrl }) => [
        breadcrumbJsonLd([
          {
            name: $localize`:@@breadcrumb.home:Accueil`,
            url: siteUrl + absolutePath('home', lang),
          },
          {
            name: $localize`:@@breadcrumb.accommodations:Nos hébergements`,
            url: siteUrl + absolutePath('accommodations', lang),
          },
          { name, url: siteUrl + absolutePath('accommodationDetail', lang, { slug }) },
        ]),
      ],
    });
  }
}
