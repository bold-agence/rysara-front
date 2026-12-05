import { Injectable, Renderer2, RendererFactory2, inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';

/**
 * Classes posées sur <body>, attendues par rysara.css : `loading` / `ready` (écran de chargement),
 * `logo-top`, `menu-open`, `book-open`, `page-resa`, `has-cur`.
 * Passe par Renderer2 : fonctionne aussi pendant le rendu serveur (les classes sont alors dans le HTML).
 */
@Injectable({ providedIn: 'root' })
export class BodyClassService {
  private readonly document = inject(DOCUMENT);
  private readonly renderer: Renderer2 = inject(RendererFactory2).createRenderer(null, null);

  has(className: string): boolean {
    return this.document.body.classList.contains(className);
  }

  toggle(className: string, on: boolean): void {
    if (on) {
      this.renderer.addClass(this.document.body, className);
    } else {
      this.renderer.removeClass(this.document.body, className);
    }
  }
}
