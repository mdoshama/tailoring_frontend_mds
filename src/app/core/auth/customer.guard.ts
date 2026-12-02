import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { CustomerAuthService } from './customer-auth.service';

/**
 * Sends anyone who is not signed in to the sign-in page, and brings them back afterwards.
 * The server enforces this again on every call.
 */
export const customerGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(CustomerAuthService);
  const router = inject(Router);
  return (await auth.restore()) ? true : router.createUrlTree(['/sign-in'], { queryParams: { next: state.url } });
};
