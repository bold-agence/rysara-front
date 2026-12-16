import { Injectable, Injector, PLATFORM_ID, afterNextRender, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { NavigationCancel, NavigationEnd, NavigationError, Router } from '@angular/router';
import { BodyClassService } from '../platform/body-class.service';
import { BrowserStorageService } from '../platform/browser-storage.service';
import { MotionPreferencesService } from '../platform/motion-preferences.service';
import { STORAGE_KEYS } from '../platform/storage-keys';
import { ScrollEventsService } from '../scroll/scroll-events.service';
import { SmoothScrollService } from '../scroll/smooth-scroll.service';
import { arrivalField } from './anchors';
import { OverlayService } from './overlay.service';

/** Durées du template (rysara.js), en millisecondes. */
export const TRANSITION_TIMINGS = {
  /** Fermeture du rideau avant de changer de page. */
  curtain: 780,
  /** Écran de chargement : première page de la session, puis pages suivantes. */
  firstVisit: 1500,
  nextVisit: 1100,
  /** Délai de secours si la page tarde à se charger. */
  firstVisitFallback: 4000,
  nextVisitFallback: 3000,
  /** Début du tracé de la ligne sous le logo. */
  lineFirstVisit: 500,
  lineNextVisit: 350,
} as const;

/** Écart (px) en dessous duquel deux positions de défilement sont considérées identiques. */
const SCROLL_TOLERANCE = 2;

/**
 * Écran de chargement et rideau entre les pages, comme le template :
 * - à l'ouverture du site : logo qui s'ouvre, ligne, puis le rideau se lève (1,5 s la première fois
 *   dans la session, 1,1 s ensuite) ; <body> passe de `loading` à `ready` ;
 * - vers une autre page : le rideau tombe (780 ms), la page change dessous, puis l'écran de chargement
 *   se rejoue (1,1 s) ;
 * - avec moins d'animations demandées : ni rideau ni attente.
 * Ancre dans l'adresse (`/notre-hotel/#histoire`, à l'ouverture, au retour arrière ou après un clic) :
 * la page est placée sur la section pendant que l'écran la couvre, puis encore juste avant qu'il se
 * lève, sans délai. Le visiteur ne voit ni le haut de la page ni de saut. Dans la même page, l'ancre
 * est rejointe par une glissade (ou un saut, avec moins d'animations).
 * Focus à l'arrivée : le contenu de la page, ou, pour une ancre marquée `data-arrival-focus` (formulaire
 * de Contact), son premier champ ; toujours sans défilement.
 * Le HTML rendu par le serveur contient l'écran de chargement fermé ; tout le reste se passe dans le
 * navigateur.
 */
@Injectable({ providedIn: 'root' })
export class PageTransitionService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly router = inject(Router);
  private readonly bodyClass = inject(BodyClassService);
  private readonly storage = inject(BrowserStorageService);
  private readonly motion = inject(MotionPreferencesService);
  private readonly smoothScroll = inject(SmoothScrollService);
  private readonly scrollEvents = inject(ScrollEventsService);
  private readonly overlay = inject(OverlayService);
  private readonly injector = inject(Injector);

  /** Rideau levé (classe `done` de l'écran de chargement). */
  readonly loaderDone = signal(false);
  /** Rideau qui tombe avant un changement de page (classe `leaving`). */
  readonly leaving = signal(false);
  /** Change à chaque changement de page : l'intérieur de l'écran est recréé et ses animations rejouent. */
  readonly cycle = signal(0);
  /** Logo de l'écran ouvert (classe `is-open`) et ligne tracée. */
  readonly logoOpen = signal(false);
  readonly lineDrawn = signal(false);

  private finished = false;
  private covering = false;
  private started = false;
  /** Navigation initiale encore en cours au démarrage (sa fin ne doit rien fermer). */
  private initialNavigation = false;
  private lastPath: string | null = null;
  /** Dernière position donnée par `placeScroll` (pour ne pas déplacer un visiteur qui a défilé). */
  private placedTop: number | null = null;
  private timers: ReturnType<typeof setTimeout>[] = [];

  /** Classes de départ de <body>, posées aussi pendant le rendu serveur. */
  initBodyClasses(): void {
    this.bodyClass.toggle('loading', true);
    // Comme le template : le logo de l'en-tête est affiché tel quel en haut de page.
    this.bodyClass.toggle('logo-top', true);
  }

  /** Démarre l'écran de chargement et le suivi des changements de page (navigateur seulement). */
  start(): void {
    if (!this.isBrowser || this.started) {
      return;
    }
    this.started = true;
    try {
      history.scrollRestoration = 'manual';
    } catch {
      // Navigateur sans cette option : rien à faire.
    }
    const firstVisit = !this.storage.getSession(STORAGE_KEYS.visited);
    this.storage.setSession(STORAGE_KEYS.visited, '1');
    this.lastPath = this.currentPath();
    this.initialNavigation = !this.router.navigated;
    void this.smoothScroll.init();
    // Sous l'écran de chargement : déjà sur la section de l'adresse, ou en haut de la page.
    this.placeScroll(this.addressFragment());
    this.watchRouter();
    window.addEventListener('pageshow', (event) => {
      // Retour arrière depuis le cache du navigateur : la page est déjà prête.
      if (event.persisted) {
        this.leaving.set(false);
        this.loaderDone.set(true);
      }
    });

    const wait = this.motion.reducedMotion
      ? 0
      : firstVisit
        ? TRANSITION_TIMINGS.firstVisit
        : TRANSITION_TIMINGS.nextVisit;
    this.playOpening(firstVisit);
    const finishAfterLoad = () => this.later(() => this.finish(false), wait);
    if (document.readyState === 'complete') {
      finishAfterLoad();
    } else {
      window.addEventListener('load', finishAfterLoad, { once: true });
    }
    this.later(
      () => this.finish(false),
      firstVisit ? TRANSITION_TIMINGS.firstVisitFallback : TRANSITION_TIMINGS.nextVisitFallback,
    );
  }

  /**
   * Appelé par le garde des routes avant d'afficher une autre page : fait tomber le rideau et
   * attend qu'il couvre l'écran. Rien côté serveur, ni pour la première page.
   */
  beforeNavigate(): Promise<boolean> | boolean {
    if (!this.isBrowser || !this.router.navigated || this.motion.reducedMotion) {
      return true;
    }
    this.clearTimers();
    this.finished = false;
    this.covering = true;
    this.loaderDone.set(false);
    this.leaving.set(true);
    return new Promise((resolve) => {
      this.later(() => {
        // Sous le rideau : on ferme ce qui est ouvert et on revient en haut, comme une page neuve.
        this.overlay.closeAll(false);
        this.bodyClass.toggle('ready', false);
        this.bodyClass.toggle('loading', true);
        this.smoothScroll.stop();
        this.smoothScroll.jumpToTop();
        this.logoOpen.set(false);
        this.lineDrawn.set(false);
        resolve(true);
      }, TRANSITION_TIMINGS.curtain);
    });
  }

  /** Lien vers une autre application (l'autre langue) : rideau, puis chargement complet. */
  leaveTo(href: string): void {
    if (!this.isBrowser) {
      return;
    }
    if (this.motion.reducedMotion) {
      location.href = href;
      return;
    }
    this.clearTimers();
    this.loaderDone.set(false);
    this.leaving.set(true);
    this.later(() => (location.href = href), TRANSITION_TIMINGS.curtain);
  }

  private watchRouter(): void {
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd && this.initialNavigation) {
        // Page affichée dès l'ouverture : le rideau peut s'être levé avant la fin de cette navigation
        // (pages qui attendent l'API), et le visiteur avoir déjà ouvert le menu ou le panneau.
        this.initialNavigation = false;
        this.lastPath = this.currentPath();
        const fragment = this.routerFragment();
        if (this.finished && fragment) {
          // La page hydratée est celle du serveur : la section n'a normalement pas bougé. Sinon, et si
          // le visiteur n'a pas défilé entre-temps, on la rejoint (saut, sans animation).
          this.afterRender(() => {
            const target = this.smoothScroll.anchorTop(fragment);
            if (target !== null && this.untouched() && !this.near(target)) {
              this.placeScroll(fragment);
            }
          });
        }
      } else if (event instanceof NavigationEnd) {
        this.afterNavigate();
      } else if (
        (event instanceof NavigationCancel || event instanceof NavigationError) &&
        this.covering
      ) {
        // Changement de page abandonné : on relève le rideau sur la page actuelle.
        this.covering = false;
        this.leaving.set(false);
        this.finish(true);
      }
    });
  }

  private afterNavigate(): void {
    const path = this.currentPath();
    const samePage = path === this.lastPath;
    this.lastPath = path;
    const fragment = this.routerFragment();

    if (this.covering) {
      // Nouvelle page sous le rideau : l'écran de chargement se rejoue, et la page est placée sur sa
      // section (ou en haut) dès qu'elle est affichée, avant que le rideau se lève.
      this.covering = false;
      this.leaving.set(false);
      this.cycle.update((value) => value + 1);
      this.playOpening(false);
      this.placeOnArrival(fragment);
      this.later(() => this.finish(true), TRANSITION_TIMINGS.nextVisit);
      return;
    }
    if (!this.finished) {
      return;
    }
    // Même page (ancre) ou changement de page sans rideau (moins d'animations demandées).
    this.overlay.closeAll(samePage);
    if (samePage) {
      if (fragment) {
        this.smoothScroll.scrollToAnchor(fragment);
      }
      return;
    }
    // Sans rideau : placée dès qu'elle est affichée, avant d'être peinte.
    this.placeOnArrival(fragment, () => this.focusContent(fragment));
  }

  /** Nouvelle page : placée sur sa section (ou en haut) dès son rendu, avant d'être peinte. */
  private placeOnArrival(fragment: string | null, then?: () => void): void {
    this.afterRender(() => {
      this.placeScroll(fragment);
      then?.();
    });
  }

  private playOpening(firstVisit: boolean): void {
    requestAnimationFrame(() => this.logoOpen.set(true));
    // Comme le template, la ligne se trace même si le rideau se lève avant (pas d'annulation).
    setTimeout(
      () => this.lineDrawn.set(true),
      firstVisit ? TRANSITION_TIMINGS.lineFirstVisit : TRANSITION_TIMINGS.lineNextVisit,
    );
  }

  /** Le rideau se lève : la page est prête. `afterNavigation` : changement de page dans le site. */
  private finish(afterNavigation: boolean): void {
    if (this.finished) {
      return;
    }
    this.finished = true;
    this.clearTimers();
    this.bodyClass.toggle('loading', false);
    this.bodyClass.toggle('ready', true);
    this.smoothScroll.start();
    // Dernière mise en place, dans la même tâche que le lever du rideau (photos et polices chargées
    // entre-temps) : la première image peinte est déjà à la bonne position.
    const fragment = this.initialNavigation ? this.addressFragment() : this.routerFragment();
    this.placeScroll(fragment);
    this.leaving.set(false);
    this.loaderDone.set(true);
    if (afterNavigation) {
      this.focusContent(fragment);
    } else {
      // Ouverture directe d'une adresse avec ancre : seul un champ demandé reçoit le focus.
      arrivalField(fragment)?.focus({ preventScroll: true });
    }
  }

  /**
   * Saut immédiat à l'ancre (avec la place de l'en-tête), ou en haut de la page sans ancre ou si elle
   * n'existe pas. L'en-tête prend ensuite l'état de cette position ; s'il change de hauteur, la position
   * est recalculée une fois.
   */
  private placeScroll(fragment: string | null): void {
    if (!fragment || !this.smoothScroll.scrollToAnchor(fragment, true)) {
      this.smoothScroll.jumpToTop();
      this.scrollEvents.refresh();
      this.placedTop = window.scrollY;
      return;
    }
    this.scrollEvents.refresh();
    const target = this.smoothScroll.anchorTop(fragment);
    if (target !== null && !this.near(target)) {
      this.smoothScroll.jumpTo(target);
      this.scrollEvents.refresh();
    }
    this.placedTop = window.scrollY;
  }

  /** Ancre de l'adresse du navigateur (avant que le routeur ait fini sa première navigation). */
  private addressFragment(): string | null {
    const raw = location.hash.slice(1);
    if (!raw) {
      return null;
    }
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }

  private routerFragment(): string | null {
    return this.router.parseUrl(this.router.url).fragment;
  }

  /** Vrai si la page est à `top` (à la tolérance près). */
  private near(top: number): boolean {
    return Math.abs(window.scrollY - top) <= SCROLL_TOLERANCE;
  }

  /** Vrai si le visiteur n'a pas défilé depuis le dernier placement. */
  private untouched(): boolean {
    return this.placedTop !== null && this.near(this.placedTop);
  }

  /** Après le prochain rendu de l'application (la nouvelle page est dans le DOM, pas encore peinte). */
  private afterRender(callback: () => void): void {
    afterNextRender({ write: callback }, { injector: this.injector });
  }

  /**
   * Après un changement de page, le focus va au contenu (lecteurs d'écran, clavier), ou au premier
   * champ de l'ancre qui le demande. `preventScroll` : la page reste là où elle a été placée.
   */
  private focusContent(fragment: string | null): void {
    (arrivalField(fragment) ?? document.getElementById('top'))?.focus({ preventScroll: true });
  }

  private currentPath(): string {
    return this.router.parseUrl(this.router.url).root.toString();
  }

  private later(callback: () => void, delay: number): void {
    this.timers.push(setTimeout(callback, delay));
  }

  private clearTimers(): void {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }
}
