FROM golang:1.24-bookworm AS build
ARG MINIO_RELEASE=RELEASE.2025-10-15T17-29-55Z
ARG MC_RELEASE=RELEASE.2025-08-13T08-35-41Z
ENV CGO_ENABLED=0 GOBIN=/opt/minio-bin
RUN --mount=type=cache,id=exam-prep-go-mod,target=/go/pkg/mod \
    --mount=type=cache,id=exam-prep-go-build,target=/root/.cache/go-build \
    go install github.com/minio/minio@${MINIO_RELEASE}
RUN --mount=type=cache,id=exam-prep-go-mod,target=/go/pkg/mod \
    --mount=type=cache,id=exam-prep-go-build,target=/root/.cache/go-build \
    go install github.com/minio/mc@${MC_RELEASE}

FROM debian:bookworm-slim
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl \
  && rm -rf /var/lib/apt/lists/*
COPY --from=build /opt/minio-bin/ /usr/local/bin/
EXPOSE 9000 9001
VOLUME /data
ENTRYPOINT ["minio"]
