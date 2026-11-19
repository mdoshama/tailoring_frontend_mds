/** Production. The API is served from the same origin under /api (via a hosting rewrite). */
export const environment = {
  production: true,
  apiBaseUrl: '/api/v1',
} as const;
