#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ "${1:-}" != '--delete-local-data' ]]; then
  printf '%s\n' 'DESTRUCTIVE: this deletes the local PostgreSQL, Redis and MinIO volumes.' \
    'Run pnpm infra:reset:data --delete-local-data to confirm.' >&2
  exit 2
fi
docker compose -p exam-prep -f docker-compose.yml down --volumes
