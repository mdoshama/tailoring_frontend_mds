import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AdminAuthService } from './admin-auth.service';

/**
 * If the server says the staff session is gone, go to the sign-in page, saying why, and remember the page the
 * person was on so signing in again brings them straight back to it.
 */
export const adminSessionInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AdminAuthService);
  const router = inject(Router);
  return next(req).pipe(
    catchError((error: unknown) => {
      const status = (error as { status?: number } | null)?.status;
      const isAdminCall = req.url.includes('/admin/') && !req.url.includes('/admin/auth/');
      if (status === 401 && isAdminCall) {
        auth.expire();
        if (!router.url.startsWith('/admin/login')) {
          void router.navigate(['/admin/login'], { queryParams: { next: router.url, expired: 1 } });
        }
      }
      return throwError(() => error);
    }),
  );
};
