# syntax=docker/dockerfile:1

FROM golang:1.27-alpine AS build

WORKDIR /src

COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/monitoring .

FROM node:24-alpine AS assets

WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY resources ./resources
COPY public ./public
COPY vite.config.ts tsconfig.json ./
RUN npm run build

FROM alpine:3.21

RUN apk add --no-cache ca-certificates tzdata curl \
    && addgroup -S app && adduser -S -G app app

ENV APP_ENV=production \
    TZ=Asia/Jakarta \
    SERVER_HOST=0.0.0.0 \
    SERVER_PORT=8000

WORKDIR /app

COPY --from=build /out/monitoring ./monitoring
COPY --from=assets /src/public/build ./public/build
COPY config ./config

RUN mkdir -p storage/framework storage/logs storage/app/private storage/app/public bin \
    && chown -R app:app storage \
    && ln -s /app/monitoring /app/bin/monitoring

USER app

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD curl -fsS "http://127.0.0.1:${SERVER_PORT:-8000}/up" || exit 1

ENTRYPOINT ["./monitoring"]
CMD ["serve"]
