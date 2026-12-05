#!/usr/bin/env bash
source "$(dirname "$0")/backup-common.sh"

backup_dir="$(make_backup_dir postgres)"
trap 'if [[ ! -f "$backup_dir/SHA256SUMS" ]]; then rm -rf -- "$backup_dir"; fi' EXIT
compose exec -T postgres /bin/sh -ec '
  export PGPASSWORD="$POSTGRES_PASSWORD"
  exec pg_dump -h 127.0.0.1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --no-owner --no-acl
' >"$backup_dir/database.dump"
(
  cd "$backup_dir"
  checksums database.dump >SHA256SUMS.pending
  mv SHA256SUMS.pending SHA256SUMS
)
printf '%s\n' "$backup_dir"
