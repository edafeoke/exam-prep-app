# Backup, restore and migration

## Local backup and restore drill

Backups default to `infrastructure/backups`. Set `BACKUP_ROOT` to another private folder or mounted volume as needed. Each run creates a fresh directory. Database backups include a custom-format dump and checksum. Storage backups contain current object bytes by key and a checksum manifest. Use S3-to-S3 replication for a migration that must preserve object metadata and handle version history separately if versioning is enabled.

```sh
pnpm backup:db
pnpm backup:storage
pnpm backup:verify PATH_TO_BACKUP_DIRECTORY
pnpm restore:db PATH_TO_DATABASE_BACKUP --target exam_prep_restore_test
```

Verify both backup directories. The restore command verifies the dump and creates a new database. It refuses the application database and fails if the target already exists. Verify the restored categories and migration history with a read-only query. Change the API database URL temporarily only in an isolated copy of the environment.

```sh
docker compose exec -T postgres sh -ec \
  'psql -U "$POSTGRES_USER" -d exam_prep_restore_test -c "SELECT count(*) FROM \"ExamCategory\";"'
```

On Ubuntu, set `BACKUP_COMPOSE_FILE`, `BACKUP_ENV_FILE`, and `BACKUP_ROOT` in the backup process environment to use the production stack and an externally mounted or synchronized destination. Keep an encrypted off-host copy and secure any keys separately.

## Move to the VPS

1. Record the source Postgres and Redis major versions, database encoding, object bucket and prefix, Redis queue namespace, and any scheduled jobs. Prepare equivalent target services on a private network and keep the target API and worker stopped. Lower DNS TTL ahead of the cutover.
2. Test with a rehearsal backup. Restore with standard `pg_restore` to an empty database on the same PostgreSQL major or a supported newer version. Database roles are created separately. The dump carries Prisma migration history, which lets `prisma migrate deploy` apply subsequent migrations.
3. During the final cutover, pause source writes, including API traffic, workers and jobs. Create fresh database and storage backups while writes are paused. Use `pg_dump -Fc --no-owner --no-acl` for the database and `pg_restore --single-transaction --exit-on-error --no-owner --no-acl` on the destination. This preserves schema, records, IDs and migration history.
4. Mirror objects between S3-compatible endpoints with a tool such as `mc mirror --preserve source/BUCKET destination/BUCKET`. Use private credentials and a transport that preserves confidential data. Compare counts and sample object content. Keep original keys and use the destination endpoint in environment configuration.
5. Prefer draining Redis jobs and starting clean when PostgreSQL can reconstruct queue state. If pending jobs must move, stop the source producers, workers and Redis cleanly, then copy the entire Redis data directory including its append-only directory and manifest. Restore into an empty stopped target volume with matching Redis version and file ownership. Start Redis and verify pending and delayed jobs before starting workers.
6. Apply outstanding migrations, confirm API health and test the admin, worker, catalog, signed storage downloads and mobile sign-in where enabled. Compare source and destination row counts and verify backup checksums before changing DNS. Verify HTTPS and keep the source read-only after switching traffic.
7. Keep the source and off-host backups until the rollback window closes. If destination writes have occurred and rollback is needed, pause writes and reconcile destination changes before pointing clients back to the source. DNS alone cannot reverse a write.

Treat PostgreSQL and the object store as permanent data. Container rebuilds and deployment updates reuse named volumes. Do not run volume-deletion commands during migration.
