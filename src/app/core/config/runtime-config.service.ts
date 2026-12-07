import { Injectable, inject } from '@angular/core';
import { HttpBackend, HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { RuntimeConfig, isRuntimeConfig } from './runtime-config.model';
import { RUNTIME_CONFIG_PATH, SERVER_RUNTIME_CONFIG } from './runtime-config.token';

/**
 * Configuration d'exécution (adresse de l'API et du site).
 * - Serveur : valeurs lues au démarrage (SERVER_RUNTIME_CONFIG), disponibles tout de suite.
 * - Navigateur : /config.json, demandé une seule fois, au premier besoin (premier appel à l'API ou
 *   première mise à jour des balises de référencement), donc sans retarder l'affichage.
 *   En cas d'échec, la demande est refaite au besoin suivant.
 */
@Injectable({ providedIn: 'root' })
export class RuntimeConfigService {
  private readonly serverConfig = inject(SERVER_RUNTIME_CONFIG, { optional: true });
  /** Sans les intercepteurs : /config.json n'est pas une requête vers l'API. */
  private readonly http = new HttpClient(inject(HttpBackend));
  private loaded: RuntimeConfig | null = this.serverConfig;
  private pending: Promise<RuntimeConfig> | null = null;

  /** Configuration déjà connue (serveur, ou navigateur après le premier chargement), sinon `null`. */
  get current(): RuntimeConfig | null {
    return this.loaded;
  }

  /** Adresse de l'API pour les requêtes faites ici (serveur : adresse interne si fournie). */
  async apiBaseUrl(): Promise<string> {
    if (this.serverConfig) {
      return this.serverConfig.apiServerUrl;
    }
    return (await this.load()).apiUrl;
  }

  load(): Promise<RuntimeConfig> {
    if (this.loaded) {
      return Promise.resolve(this.loaded);
    }
    this.pending ??= firstValueFrom(this.http.get<unknown>(RUNTIME_CONFIG_PATH))
      .then((value) => {
        if (!isRuntimeConfig(value)) {
          throw new Error(`Invalid ${RUNTIME_CONFIG_PATH}`);
        }
        this.loaded = value;
        return value;
      })
      .finally(() => (this.pending = null));
    return this.pending;
  }
}
