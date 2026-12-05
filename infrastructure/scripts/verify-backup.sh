#!/usr/bin/env bash
source "$(dirname "$0")/backup-common.sh"

if [[ $# -ne 1 || ! -d "$1" ]]; then
  printf '%s\n' 'Usage: pnpm backup:verify BACKUP_DIRECTORY' >&2
  exit 2
fi
cd "$1"
if [[ ! -s SHA256SUMS ]]; then
  printf '%s\n' 'Missing backup checksum manifest.' >&2
  exit 1
fi
checksums -c SHA256SUMS
if [[ -f database.dump ]]; then
  compose exec -T postgres pg_restore --list <database.dump >/dev/null
fi
