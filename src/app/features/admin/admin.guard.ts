import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AdminAuthService, StaffRole } from './admin-auth.service';

/** Where to come back to after signing in; nothing for the staff home page itself. */
function next(url: string): { next?: string } {
  return url && url !== '/admin' ? { next: url } : {};
}

/**
 * A page inside the admin portal that is safe to return to after signing in: never another site, never the
 * sign-in page itself.
 */
export function safeAdminPath(next: string | undefined): string {
  return next && /^\/admin(\/|\?|$)/.test(next) && !next.startsWith('/admin/login') ? next : '/admin';
}

/** Sends anyone without a staff session to the login page. The server enforces this again on every call. */
export const adminGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AdminAuthService);
  const router = inject(Router);
  return (await auth.restore()) ? true : router.createUrlTree(['/admin/login'], { queryParams: next(state.url) });
};

/**
 * Keeps a page for the roles named in its route data, e.g. data: { roles: ['ADMIN'] }.
 * Anyone else is taken to the staff home page. This only tidies the screen: the server
 * refuses the same calls by role, whatever the browser shows.
 */
export const roleGuard: CanActivateFn = async (route, state) => {
  const auth = inject(AdminAuthService);
  const router = inject(Router);
  if (!(await auth.restore())) {
    return router.createUrlTree(['/admin/login'], { queryParams: next(state.url) });
  }
  const roles = route.data['roles'] as readonly StaffRole[] | undefined;
  const role = auth.profile()?.role;
  return !roles || (role !== undefined && roles.includes(role)) ? true : router.createUrlTree(['/admin']);
};
