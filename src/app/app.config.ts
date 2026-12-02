import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import {
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
} from '@angular/router';
import { routes } from './app.routes';
import { adminSessionInterceptor } from './features/admin/admin-session.interceptor';
import { apiErrorInterceptor } from './core/http/api-error.interceptor';
import { customerSessionInterceptor } from './core/auth/customer-session.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
    ),
    // Angular's built-in XSRF protection stays on (XSRF-TOKEN cookie -> X-XSRF-TOKEN header).
    provideHttpClient(withFetch(), withInterceptors([adminSessionInterceptor, customerSessionInterceptor, apiErrorInterceptor])),
  ],
};
