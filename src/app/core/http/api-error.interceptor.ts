import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { ApiProblem } from './api';

/**
 * Normalises every failed API call into an ApiProblem, so components show a
 * friendly message and never render raw server output.
 */
export const apiErrorInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) {
        return throwError(() => error);
      }
      const body = typeof error.error === 'object' && error.error !== null ? error.error : {};
      const problem: ApiProblem = {
        status: error.status,
        title: error.status === 0 ? 'Network error' : (body.title ?? 'Request failed'),
        detail:
          error.status === 0
            ? 'Could not reach the server. Please check your connection.'
            : body.detail,
        errors: body.errors,
        requestId: error.headers?.get('X-Request-Id') ?? undefined,
      };
      return throwError(() => problem);
    }),
  );
