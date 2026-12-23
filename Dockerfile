FROM node:22-bookworm-slim AS web
WORKDIR /web
COPY package*.json ./
RUN npm ci
COPY . .
ENV VITE_API_URL=/api
# nginx reads the site as another user, so files copied from public/ must be readable
RUN npm run build && chmod -R a+rX dist
FROM nginx:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=web /web/dist /usr/share/nginx/html
