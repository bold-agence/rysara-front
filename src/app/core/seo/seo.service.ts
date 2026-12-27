import { DOCUMENT } from '@angular/common';
import { Injectable, Renderer2, RendererFactory2, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { RuntimeConfigService } from '../config/runtime-config.service';
import { HotelInfoStore } from '../data/settings/hotel-info.store';
import { CURRENT_LANG } from '../i18n/current-lang';
import { pageOf } from '../i18n/localized-route.service';
import { LANGS, Lang, absolutePath } from '../i18n/route-paths';
import { PageSeo, RouteSeo } from './seo.model';
import { siteName } from './site-texts';
import { DEFAULT_SEO_IMAGE, serializeJsonLd } from './structured-data';

/** Locale Open Graph de chaque langue. */
const OG_LOCALES: Record<Lang, string> = { fr: 'fr_FR', en: 'en_GB' };
const JSON_LD_ID = 'ry-structured-data';

/**
 * Balises de référencement de la page affichée : titre, description, robots, adresse canonique
 * absolue (SITE_URL), liens hreflang fr / en / x-default (le français), Open Graph et données
 * structurées.
 * - Rendu serveur : tout est écrit dans le HTML envoyé (c'est ce que lisent les moteurs).
 * - Navigateur : mis à jour à chaque changement de page ; les adresses absolues attendent
 *   /config.json s'il n'est pas encore lu.
 * Une route déclare ses balises dans `data.seo` (le titre vient de `title`) ; une page dont les
 * balises dépendent de données de l'API appelle `update()` elle-même.
 */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly document = inject(DOCUMENT);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly router = inject(Router);
  private readonly config = inject(RuntimeConfigService);
  private readonly lang = inject(CURRENT_LANG);
  private readonly hotel = inject(HotelInfoStore);
  private readonly renderer: Renderer2 = inject(RendererFactory2).createRenderer(null, null);
  /** Numéro de la dernière mise à jour : une réponse tardive de /config.json ne l'écrase pas. */
  private generation = 0;
  private watching = false;

  /** Applique les `data.seo` des routes à chaque fin de navigation. */
  watchRouter(): void {
    if (this.watching) {
      return;
    }
    this.watching = true;
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => {
      const snapshot = this.router.routerState.snapshot.root;
      const route = deepest(snapshot);
      const seo = route.data['seo'] as RouteSeo | undefined;
      if (seo) {
        const { key, params } = pageOf(snapshot);
        this.update({ ...seo, title: route.title ?? '', page: key ? { key, params } : null });
      }
    });
  }

  update(seo: PageSeo): void {
    const generation = ++this.generation;
    this.title.setTitle(seo.title);
    this.setMeta('name', 'description', seo.description);
    this.setMeta('name', 'robots', seo.noindex ? 'noindex' : null);
    this.setMeta('property', 'og:type', 'website');
    this.setMeta('property', 'og:site_name', siteName());
    this.setMeta('property', 'og:title', seo.title);
    this.setMeta('property', 'og:description', seo.description);
    this.setMeta('property', 'og:locale', OG_LOCALES[this.lang]);
    this.setMeta(
      'property',
      'og:locale:alternate',
      OG_LOCALES[LANGS.find((lang) => lang !== this.lang) ?? 'fr'],
    );

    const known = this.config.current;
    if (known) {
      this.applyAbsoluteUrls(seo, known.siteUrl);
      return;
    }
    this.config
      .load()
      .then(({ siteUrl }) => {
        if (generation === this.generation) {
          this.applyAbsoluteUrls(seo, siteUrl);
        }
      })
      .catch(() => {
        // Sans configuration, les adresses absolues restent celles de la page précédente.
      });
  }

  private applyAbsoluteUrls(seo: PageSeo, siteUrl: string): void {
    const page = seo.page;
    const canonical = page ? siteUrl + absolutePath(page.key, this.lang, page.params) : null;
    this.setLink('canonical', null, canonical);
    for (const lang of LANGS) {
      this.setLink(
        'alternate',
        lang,
        page && !seo.noindex ? siteUrl + absolutePath(page.key, lang, page.params) : null,
      );
    }
    this.setLink(
      'alternate',
      'x-default',
      page && !seo.noindex ? siteUrl + absolutePath(page.key, 'fr', page.params) : null,
    );
    this.setMeta('property', 'og:url', canonical);
    this.setMeta('property', 'og:image', absoluteImageUrl(siteUrl, seo.image ?? DEFAULT_SEO_IMAGE));
    this.setMeta('property', 'og:image:alt', seo.imageAlt ?? null);
    this.setJsonLd(
      seo.jsonLd
        ? serializeJsonLd(seo.jsonLd({ siteUrl, lang: this.lang, hotel: this.hotel.info() }))
        : null,
    );
  }

  /** Écrit (ou retire, avec `null`) une balise <meta>. */
  private setMeta(attribute: 'name' | 'property', key: string, content: string | null): void {
    const selector = `${attribute}="${key}"`;
    if (content === null) {
      this.meta.removeTag(selector);
    } else {
      this.meta.updateTag({ [attribute]: key, content }, selector);
    }
  }

  /** Écrit (ou retire) un <link rel="canonical"> ou <link rel="alternate" hreflang="…">. */
  private setLink(
    rel: 'canonical' | 'alternate',
    hreflang: string | null,
    href: string | null,
  ): void {
    const selector = hreflang ? `link[rel="${rel}"][hreflang="${hreflang}"]` : `link[rel="${rel}"]`;
    let link = this.document.head.querySelector<HTMLLinkElement>(selector);
    if (href === null) {
      link?.remove();
      return;
    }
    if (!link) {
      link = this.renderer.createElement('link') as HTMLLinkElement;
      this.renderer.setAttribute(link, 'rel', rel);
      if (hreflang) {
        this.renderer.setAttribute(link, 'hreflang', hreflang);
      }
      this.renderer.appendChild(this.document.head, link);
    }
    this.renderer.setAttribute(link, 'href', href);
  }

  private setJsonLd(json: string | null): void {
    let script = this.document.getElementById(JSON_LD_ID);
    if (json === null) {
      script?.remove();
      return;
    }
    if (!script) {
      script = this.renderer.createElement('script') as HTMLScriptElement;
      this.renderer.setAttribute(script, 'id', JSON_LD_ID);
      this.renderer.setAttribute(script, 'type', 'application/ld+json');
      this.renderer.appendChild(this.document.head, script);
    }
    script.textContent = json;
  }
}

function deepest(root: ActivatedRouteSnapshot): ActivatedRouteSnapshot {
  let route = root;
  while (route.firstChild) {
    route = route.firstChild;
  }
  return route;
}

/**
 * Adresse absolue d'une image de partage : un chemin du site (`/assets/…`, caractères spéciaux
 * encodés) est placé après SITE_URL ; une adresse déjà complète (photo hébergée ailleurs) est gardée
 * telle quelle.
 */
export function absoluteImageUrl(siteUrl: string, image: string): string {
  if (/^https?:\/\//i.test(image)) {
    return image;
  }
  return siteUrl + encodeURI(image.startsWith('/') ? image : '/' + image);
}
