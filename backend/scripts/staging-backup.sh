#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
mkdir -p backups
STAMP=$(date +%Y%m%d-%H%M%S)
OUT="backups/his-staging-${STAMP}.dump"

docker compose -f compose.staging.yml --env-file .env.staging exec -T postgres \
  pg_dump -U his -d his -Fc > "${OUT}"

echo "Backup written to ${OUT}"
