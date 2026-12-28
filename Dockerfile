FROM golang:1.27.4-bookworm AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o /out/carniceria ./cmd/carniceria

FROM debian:bookworm-slim
RUN apt-get update \
	&& apt-get install -y --no-install-recommends ca-certificates \
	&& rm -rf /var/lib/apt/lists/* \
	&& useradd --system --uid 65532 --create-home app
WORKDIR /app
COPY --from=build /out/carniceria /app/carniceria
COPY migrations /app/migrations
RUN mkdir -p /app/data/uploads/personal /app/data/impresion && chown -R app:app /app
USER app
EXPOSE 8080
ENTRYPOINT ["/app/carniceria"]
