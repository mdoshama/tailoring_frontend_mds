import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { environment } from '../environments/environment';
import { SiteFooter } from './core/layout/site-footer/site-footer';
import { SiteHeader } from './core/layout/site-header/site-header';
import { DevStatus } from './shared/dev-status/dev-status';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, SiteHeader, SiteFooter, DevStatus],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly router = inject(Router);

  /** The API status badge appears only in development builds. */
  protected readonly showDevStatus = !environment.production;

  /** The staff area has its own layout, without the public header and footer. */
  protected readonly isAdmin = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.router.url.startsWith('/admin')),
      startWith(typeof location !== 'undefined' && location.pathname.startsWith('/admin')),
    ),
    { initialValue: false },
  );
}
