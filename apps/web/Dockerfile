FROM node:22-alpine AS build
WORKDIR /workspace
COPY package.json package-lock.json .npmrc ./
COPY apps/web/package.json apps/web/package.json
RUN npm ci
COPY apps/web apps/web
RUN npm run build --workspace @jiuzhou/web

FROM nginx:stable-alpine
RUN addgroup -g 1000 jiuzhou && adduser -D -H -u 1000 -G jiuzhou jiuzhou \
    && sed -i 's/^user .*;/user jiuzhou;/' /etc/nginx/nginx.conf \
    && chown -R jiuzhou:jiuzhou /var/cache/nginx
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /workspace/apps/web/dist /usr/share/nginx/html
EXPOSE 80
