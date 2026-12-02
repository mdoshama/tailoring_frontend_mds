import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AdminAuthService, StaffRole } from './admin-auth.service';

/** Sends anyone without a staff session to the login page. The server enforces this again on every call. */
export const adminGuard: CanActivateFn = async () => {
  const auth = inject(AdminAuthService);
  const router = inject(Router);
  return (await auth.restore()) ? true : router.createUrlTree(['/admin/login']);
};

/**
 * Keeps a page for the roles named in its route data, e.g. data: { roles: ['ADMIN'] }.
 * Anyone else is taken to the staff home page. This only tidies the screen: the server
 * refuses the same calls by role, whatever the browser shows.
 */
export const roleGuard: CanActivateFn = async (route) => {
  const auth = inject(AdminAuthService);
  const router = inject(Router);
  if (!(await auth.restore())) {
    return router.createUrlTree(['/admin/login']);
  }
  const roles = route.data['roles'] as readonly StaffRole[] | undefined;
  const role = auth.profile()?.role;
  return !roles || (role !== undefined && roles.includes(role)) ? true : router.createUrlTree(['/admin']);
};
