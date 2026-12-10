#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

echo "[1/4] Backing up database before update..."
./scripts/staging-backup.sh

echo "[2/4] Pulling latest code and building images..."
docker compose -f compose.staging.yml --env-file .env.staging build --pull

echo "[3/4] Rolling services up..."
docker compose -f compose.staging.yml --env-file .env.staging up -d --remove-orphans

echo "[4/4] Verifying gateway health..."
for i in $(seq 1 20); do
  if curl -fsS http://127.0.0.1/healthz >/dev/null 2>&1; then
    echo "Staging stack is healthy."
    exit 0
  fi
  sleep 3
done

echo "Health check failed after update." >&2
exit 1
