# MDs Bespoke Tailor — Frontend

Two Angular 22 apps for MDs Bespoke Tailor, in one workspace, talking to one backend:

- **The shop** (`tailor_frontend_mds`): the public site, where customers design and order garments and book fittings.
- **The staff app** (`admin`): the order desk, customers, catalogue, prices and the team. It has its own address and its own build, so customers never download it. It is written with Bootstrap 5.

They share the code that shows the same thing in both (garment pictures, invoices, measurement lists).

## Run locally

1. Start the backend (see the backend repo README) on `http://localhost:8080`.
2. `npm ci`
3. `npm start` → the shop at http://localhost:4200
4. `npm run start:admin` → the staff app at http://localhost:4300

Both pass calls to `/api` on to the backend (`proxy.conf.json`). With two apps in the workspace, a bare `ng serve` or `ng build` asks which one: use the scripts below, or name the app (`ng serve admin`).

## Scripts

| Command | What it does |
| --- | --- |
| `npm start` | The shop's dev server, with API proxy |
| `npm run start:admin` | The staff app's dev server, with API proxy |
| `npm run build` | Production build of the shop to `dist/tailor_frontend_mds` |
| `npm run build:admin` | Production build of the staff app to `dist/admin` |
| `npm run build:all` | Both |
| `npm test` | Unit tests for both apps' code (Vitest) |

## Structure

- `src/app/core` — app-wide services, HTTP setup (`core/http`), guards
- `src/app/features` — one folder per feature (home, design, bag, account, legal…), lazy-loaded
- `src/app/features/admin` — the staff app's pages. Its entry is `src/admin-main.ts` (`admin-app.ts`, `admin-app.routes.ts`, `admin-app.config.ts`); its styles are `src/admin-styles.scss`, which is Bootstrap set to the shop's colours. Use Bootstrap classes (`btn`, `card`, `table`, `form-control`, `badge`, `alert`) for staff pages; the shop keeps its own styles and must not import anything from `features/admin`
- `src/app/shared` — reusable UI components, pipes, directives
- `src/environments` — build-time settings (`apiBaseUrl`)

## Security

- TypeScript `strict` and strict templates on; Angular escapes all template output by default — never use `innerHTML` with user or API data.
- Security headers (CSP, HSTS, frame deny…) are in `Caddyfile`, which the live site uses, and in `public/_headers` for static hosts. Keep the two in step.
- In production the API is reached same-origin at `/api`: `Caddyfile` passes it on. `Dockerfile` builds the shop into a Caddy image; the backend project's `deploy/DEPLOY.md` explains going live.
- No secrets in this repo: anything in the browser bundle is public.
