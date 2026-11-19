/** Development. /api is forwarded to http://localhost:8080 by proxy.conf.json. */
export const environment = {
  production: false,
  apiBaseUrl: '/api/v1',
} as const;
