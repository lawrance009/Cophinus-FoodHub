# The Cophinus website, served by Nginx, which is also the load balancer in front of the API.

FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Same origin as the site: Nginx forwards /api to the API instances.
ARG VITE_API_BASE_URL=/api/v1
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
RUN npm run build

FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
# The load-balancer config is mounted by docker-compose (deploy/nginx/nginx.conf).
EXPOSE 80
