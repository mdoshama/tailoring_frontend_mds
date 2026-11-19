# MDs Bespoke Tailor — Frontend

Angular 22 storefront for MDs Bespoke Tailor (public site: design & order bespoke garments, book fittings).

## Run locally

1. Start the backend (see the backend repo README) on `http://localhost:8080`.
2. `npm ci`
3. `npm start` → http://localhost:4200 (calls to `/api` are proxied to the backend by `proxy.conf.json`).

## Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Dev server with API proxy |
| `npm run build` | Production build to `dist/` |
| `npm test` | Unit tests (Vitest) |

## Structure

- `src/app/core` — app-wide services, HTTP setup (`core/http`), guards
- `src/app/features` — one folder per feature (catalogue, configurator, booking, account…), lazy-loaded
- `src/app/shared` — reusable UI components, pipes, directives
- `src/environments` — build-time settings (`apiBaseUrl`)

## Security

- TypeScript `strict` and strict templates on; Angular escapes all template output by default — never use `innerHTML` with user or API data.
- Security headers (CSP, HSTS, frame deny…) in `public/_headers`, served by the host.
- In production the API is reached same-origin at `/api` via a hosting rewrite.
- No secrets in this repo: anything in the browser bundle is public.
