import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { environment } from '../environments/environment';
import { SiteFooter } from './core/layout/site-footer/site-footer';
import { SiteHeader } from './core/layout/site-header/site-header';
import { DevStatus } from './shared/dev-status/dev-status';

/** The shop: what customers see. The staff area is a separate app (admin-app.ts). */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, SiteHeader, SiteFooter, DevStatus],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  /** The API status badge appears only in development builds. */
  protected readonly showDevStatus = !environment.production;
}
