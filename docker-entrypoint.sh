#!/bin/sh
set -e

echo "[entrypoint] Syncing database schema..."
npx prisma db push --schema=/app/prisma/schema.prisma --skip-generate

echo "[entrypoint] Starting Next.js..."
exec "$@"
