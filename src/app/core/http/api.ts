import { environment } from '../../../environments/environment';

/** Builds a URL to the backend API, e.g. apiUrl('/public/status'). */
export function apiUrl(path: string): string {
  return `${environment.apiBaseUrl}${path.startsWith('/') ? path : `/${path}`}`;
}

/** Problem response (RFC 9457) returned by the backend for every error. */
export interface ApiProblem {
  status: number;
  title: string;
  detail?: string;
  errors?: Record<string, string>;
  requestId?: string;
}
