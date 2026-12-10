#!/usr/bin/env bash
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Usage: $0 <path-to-dump-file>"
  exit 1
fi

DUMP_FILE="$1"
if [ ! -f "${DUMP_FILE}" ]; then
  echo "Dump file not found: ${DUMP_FILE}"
  exit 1
fi

cd "$(dirname "$0")/.."
docker compose -f compose.staging.yml --env-file .env.staging stop backend
docker compose -f compose.staging.yml --env-file .env.staging exec -T postgres \
  pg_restore -U his -d his --clean --if-exists --no-owner --no-privileges < "${DUMP_FILE}"
docker compose -f compose.staging.yml --env-file .env.staging start backend

echo "Restore completed from ${DUMP_FILE}"
