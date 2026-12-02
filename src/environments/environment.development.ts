/** Development. /api is forwarded to http://127.0.0.1:8080 by proxy.conf.json. */
export const environment = {
  production: false,
  apiBaseUrl: '/api/v1',
} as const;
