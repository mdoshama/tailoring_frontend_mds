import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { adminAppRoutes } from './admin-app.routes';
import { apiErrorInterceptor } from './core/http/api-error.interceptor';
import { adminSessionInterceptor } from './features/admin/admin-session.interceptor';

export const adminAppConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      adminAppRoutes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
    ),
    // Angular's built-in XSRF protection stays on (XSRF-TOKEN cookie -> X-XSRF-TOKEN header).
    provideHttpClient(withFetch(), withInterceptors([adminSessionInterceptor, apiErrorInterceptor])),
  ],
};
