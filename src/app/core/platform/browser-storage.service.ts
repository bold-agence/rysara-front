import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

/**
 * Accès à sessionStorage sans erreur : rien côté serveur, et aucune exception si le navigateur
 * refuse le stockage (navigation privée, stockage plein).
 */
@Injectable({ providedIn: 'root' })
export class BrowserStorageService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  getSession(key: string): string | null {
    if (!this.isBrowser) {
      return null;
    }
    try {
      return sessionStorage.getItem(key);
    } catch {
      return null;
    }
  }

  setSession(key: string, value: string): void {
    if (!this.isBrowser) {
      return;
    }
    try {
      sessionStorage.setItem(key, value);
    } catch {
      // Stockage refusé : le site fonctionne sans mémoire de session.
    }
  }

  removeSession(key: string): void {
    if (!this.isBrowser) {
      return;
    }
    try {
      sessionStorage.removeItem(key);
    } catch {
      // Stockage refusé : rien à effacer.
    }
  }
}
