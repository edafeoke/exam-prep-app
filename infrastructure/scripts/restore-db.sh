#!/usr/bin/env bash
source "$(dirname "$0")/backup-common.sh"

if [[ $# -ne 3 || "$2" != '--target' || ! "$3" =~ ^[a-z][a-z0-9_]{0,62}$ || ! -f "$1/database.dump" ]]; then
  printf '%s\n' 'Usage: pnpm restore:db BACKUP_DIRECTORY --target NEW_DATABASE' >&2
  exit 2
fi

backup_dir="$(cd "$1" && pwd)"
target="$3"
bash "$repo_root/infrastructure/scripts/verify-backup.sh" "$backup_dir"
compose exec -T postgres /bin/sh -ec '
  if [ "$1" = "$POSTGRES_DB" ]; then
    printf "%s\n" "Choose a new database. The application database is protected." >&2
    exit 2
  fi
  export PGPASSWORD="$POSTGRES_PASSWORD"
  createdb -h 127.0.0.1 -U "$POSTGRES_USER" "$1"
  exec pg_restore -h 127.0.0.1 -U "$POSTGRES_USER" --dbname="$1" --no-owner --no-acl --single-transaction --exit-on-error
' restore-db "$target" <"$backup_dir/database.dump"
printf 'Restored into %s.\n' "$target"
