# Build the SPA, then serve it from Caddy. Caddy also reverse-proxies the API
# and websockets to daphne, so the browser only ever talks to one origin.
FROM node:22-alpine AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# .env.production sets VITE_API_URL empty, i.e. "same origin".
RUN npm run build

FROM caddy:2-alpine
COPY --from=build /app/dist /srv
