#!/bin/sh
# Homelab entrypoint: wait for DB, apply migrations, start. No demo seeding.
set -e
if [ -z "$AUTH_SECRET" ]; then
  echo "AUTH_SECRET is required" >&2
  exit 1
fi
node ./scripts/wait-for-db.mjs
npx prisma migrate deploy
exec node server.js
