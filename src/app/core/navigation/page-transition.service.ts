import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { NavigationCancel, NavigationEnd, NavigationError, Router } from '@angular/router';
import { BodyClassService } from '../platform/body-class.service';
import { BrowserStorageService } from '../platform/browser-storage.service';
import { MotionPreferencesService } from '../platform/motion-preferences.service';
import { STORAGE_KEYS } from '../platform/storage-keys';
import { ScrollEventsService } from '../scroll/scroll-events.service';
import { SmoothScrollService } from '../scroll/smooth-scroll.service';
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
  /** Saut vers une ancre après l'ouverture. */
  anchorJump: 60,
} as const;

/**
 * Écran de chargement et rideau entre les pages, comme le template :
 * - à l'ouverture du site : logo qui s'ouvre, ligne, puis le rideau se lève (1,5 s la première fois
 *   dans la session, 1,1 s ensuite) ; <body> passe de `loading` à `ready` ;
 * - vers une autre page : le rideau tombe (780 ms), la page change dessous, puis l'écran de chargement
 *   se rejoue (1,1 s) ;
 * - avec moins d'animations demandées : ni rideau ni attente.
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
    if (!location.hash) {
      this.smoothScroll.jumpToTop();
    }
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
        // Page affichée dès l'ouverture : avec moins d'animations, le rideau peut s'être levé avant
        // la fin de cette navigation, et le visiteur avoir déjà ouvert le menu ou le panneau.
        this.initialNavigation = false;
        this.lastPath = this.currentPath();
        const fragment = this.router.parseUrl(this.router.url).fragment;
        if (this.finished && fragment) {
          // Ancre de l'adresse, inconnue du routeur quand le rideau s'est levé.
          this.placeScroll(fragment, false);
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
    const fragment = this.router.parseUrl(this.router.url).fragment;

    if (this.covering) {
      // Nouvelle page sous le rideau : l'écran de chargement se rejoue.
      this.covering = false;
      this.leaving.set(false);
      this.cycle.update((value) => value + 1);
      this.playOpening(false);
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
    this.placeScroll(fragment, true);
    this.focusContent();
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
    this.leaving.set(false);
    this.loaderDone.set(true);
    this.bodyClass.toggle('loading', false);
    this.bodyClass.toggle('ready', true);
    this.smoothScroll.start();
    this.placeScroll(this.router.parseUrl(this.router.url).fragment, false);
    if (afterNavigation) {
      this.focusContent();
    }
  }

  /** En haut de la page, ou à l'ancre de l'adresse (saut immédiat, avec la place de l'en-tête). */
  private placeScroll(fragment: string | null, immediate: boolean): void {
    if (!fragment) {
      this.smoothScroll.jumpToTop();
      this.scrollEvents.refresh();
      return;
    }
    const jump = () => {
      this.smoothScroll.scrollToAnchor(fragment, true);
      this.scrollEvents.refresh();
    };
    if (immediate) {
      jump();
    } else {
      setTimeout(jump, TRANSITION_TIMINGS.anchorJump);
    }
  }

  /** Après un changement de page, le focus va au contenu (lecteurs d'écran, clavier). */
  private focusContent(): void {
    document.getElementById('top')?.focus({ preventScroll: true });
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
