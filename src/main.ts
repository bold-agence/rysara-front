/// <reference types="@angular/localize" />

import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

// Comme le template : chaque page s'ouvre en haut (ou à son ancre), jamais à l'ancienne position.
// Réglé avant le démarrage d'Angular, pour devancer la restauration automatique du navigateur.
try {
  history.scrollRestoration = 'manual';
} catch {
  // Navigateur sans cette option : rien à faire.
}

bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));
