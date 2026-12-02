import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { CustomerAuthService } from './customer-auth.service';

/** If the server says the customer session is gone, forget the signed-in customer. */
export const customerSessionInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(CustomerAuthService);
  return next(req).pipe(
    catchError((error: unknown) => {
      const status = (error as { status?: number } | null)?.status;
      if (status === 401 && /\/me(\/|$|\?)/.test(req.url)) {
        auth.expire();
      }
      return throwError(() => error);
    }),
  );
};
