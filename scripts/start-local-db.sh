#!/usr/bin/env bash
set -euo pipefail

PORT="${1:-5433}"
DATA_DIR="/opt/homebrew/var/postgresql@16"
PG_CTL="/opt/homebrew/opt/postgresql@16/bin/pg_ctl"

if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "PostgreSQL is already listening on port $PORT"
  exit 0
fi

if [[ -x "$PG_CTL" && -d "$DATA_DIR" ]]; then
  "$PG_CTL" -D "$DATA_DIR" -o "-p $PORT" start
  echo "PostgreSQL started on port $PORT"
  exit 0
fi

echo "PostgreSQL 16 was not found in Homebrew paths."
echo "Run: docker compose up -d"
exit 1
