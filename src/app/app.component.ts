import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** Composant racine : il contiendra la mise en page commune (en-tête, pied de page) et les pages. */
@Component({
  imports: [RouterOutlet],
  selector: 'ry-root',
  styleUrl: './app.component.css',
  templateUrl: './app.component.html',
})
export class AppComponent {
  protected readonly title = signal('rysara-front');
}
