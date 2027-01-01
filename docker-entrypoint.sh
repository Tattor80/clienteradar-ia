#!/bin/sh
set -e

echo "[entrypoint] Syncing database schema..."
node /app/node_modules/prisma/build/index.js db push --schema=/app/prisma/schema.prisma

echo "[entrypoint] Starting Next.js..."
exec "$@"
