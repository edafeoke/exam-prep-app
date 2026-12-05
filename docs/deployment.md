# Deploying to an OVHcloud Ubuntu VPS

The production template runs the API, worker, admin, PostgreSQL, Redis and MinIO on standard Docker networks. Only the HTTPS reverse proxy publishes host ports. Prepare a staging host or a separate Compose project before moving real data.

1. Provision an Ubuntu VPS with Docker Engine and the Compose plugin. Give the VPS enough disk space for PostgreSQL, the object store, Docker images and backup staging. Restrict SSH by IP where practical and allow inbound HTTPS and HTTP for certificate issuance. Keep database and object storage ports private.
2. Copy the repository and create a private `.env.production` from `.env.production.example`. Set `PUBLIC_DOMAIN`, `ADMIN_URL=https://YOUR_DOMAIN`, `TLS_CERT_NAME`, fresh generator-produced secrets and a reviewed `MINIO_IMAGE`. Use independent S3 application and MinIO root credentials. The private service addresses are `postgres:5432`, `redis:6379`, `minio:9000` and `api:4000` at the default ports.
3. For bundled MinIO, make a reviewed image available to the VPS or build the pinned community source using `docker build -f infrastructure/docker/minio.Dockerfile -t exam-prep/minio:community-2025-10-15 .`. Confirm the selected image includes `mc` and `curl` for the initialization and backup commands. Review lifecycle and security updates before using a community release for live data.
4. Point the domain at the VPS. Obtain certificates using your ACME client and mount its certificate directory at `TLS_CERT_DIR`. With Certbot, an initial standalone certificate can be issued before starting Nginx. Plan automated renewal and reload the proxy when the certificate changes.
5. Bring the stack up after following the [migration procedure](migration.md) if there is existing data.

```sh
docker compose --env-file .env.production -f infrastructure/docker/compose.production.yml config --quiet
docker compose --env-file .env.production -f infrastructure/docker/compose.production.yml up -d --build
docker compose --env-file .env.production -f infrastructure/docker/compose.production.yml ps -a
```

The migration container applies checked-in Prisma migrations before the API starts. Check `https://YOUR_DOMAIN/api/v1/health`, the admin URL and the worker logs. Publish mobile builds with `EXPO_PUBLIC_API_URL=https://YOUR_DOMAIN/api/v1`. No application source changes are needed for these hostnames.

A different S3-compatible endpoint is configured through `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, access credentials and `S3_FORCE_PATH_STYLE`. Set `S3_SIGNING_ENDPOINT` only when the client-facing host differs from the internal one. Provision and copy the bucket before switching. The default production Compose template provisions a local MinIO bucket. With external storage, the unused storage service and initialization dependency can be removed from the Compose configuration while leaving the app image intact.

The current production template runs infrastructure and the API with development auth disabled. Implement real administrator and student credential issuance before opening the application to users. Add automated off-host backups with retention, restore drills, service monitoring and certificate renewal as part of the production deployment.
