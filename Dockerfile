# The shop and the staff app as one small image: both built sites, served by Caddy at two addresses. Caddy also
# passes /api to the API and looks after HTTPS. Started by the backend project's deploy/docker-compose.prod.yml.

FROM node:24-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npx ng build tailor_frontend_mds --configuration production \
 && npx ng build admin --configuration production

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /src/dist/tailor_frontend_mds/browser /srv/shop
COPY --from=build /src/dist/admin/browser /srv/admin
