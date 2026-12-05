#!/usr/bin/env bash
source "$(dirname "$0")/backup-common.sh"

backup_dir="$(make_backup_dir storage)"
backup_dir="$(cd "$backup_dir" && pwd)"
trap 'if [[ ! -f "$backup_dir/SHA256SUMS" ]]; then rm -rf -- "$backup_dir"; fi' EXIT
mkdir "$backup_dir/objects"
compose run --rm --no-deps --entrypoint /bin/sh -v "$backup_dir/objects:/backup" minio-init -ec '
  mc alias set local http://minio:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD" >/dev/null
  mc mirror --quiet "local/$S3_BUCKET" /backup
' >&2
(
  cd "$backup_dir"
  printf '%s\n' 'S3 object-content snapshot' >metadata.txt
  checksums metadata.txt >SHA256SUMS.pending
  while IFS= read -r -d '' file; do checksums "$file"; done < <(find objects -type f -print0) >>SHA256SUMS.pending
  mv SHA256SUMS.pending SHA256SUMS
)
printf '%s\n' "$backup_dir"
