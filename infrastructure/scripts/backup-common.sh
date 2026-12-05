#!/usr/bin/env bash
set -euo pipefail
umask 077

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
backup_root="${BACKUP_ROOT:-$repo_root/infrastructure/backups}"
compose_file="${BACKUP_COMPOSE_FILE:-$repo_root/docker-compose.yml}"
compose_env="${BACKUP_ENV_FILE:-$repo_root/.env}"

compose() {
  docker compose --env-file "$compose_env" -f "$compose_file" "$@"
}

checksums() {
  if command -v sha256sum >/dev/null; then
    sha256sum "$@"
  else
    shasum -a 256 "$@"
  fi
}

make_backup_dir() {
  mkdir -p "$backup_root"
  mktemp -d "$backup_root/$1-$(date -u +%Y%m%dT%H%M%SZ)-XXXXXX"
}
