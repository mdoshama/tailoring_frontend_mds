# The shop as one small image: the built site, served by Caddy, which also passes /api to the API and looks after
# HTTPS. Started by the backend project's deploy/docker-compose.prod.yml.

FROM node:24-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npx ng build --configuration production

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /src/dist/tailor_frontend_mds/browser /srv
