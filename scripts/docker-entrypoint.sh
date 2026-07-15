#!/bin/sh
set -e

if [ -z "$AUTH_SECRET" ]; then
  export AUTH_SECRET="$(node -e "console.log(require('crypto').randomBytes(32).toString('base64'))")"
  echo "Generated AUTH_SECRET for this container"
fi

echo "Waiting for PostgreSQL..."
node ./scripts/wait-for-db.mjs

echo "Applying database migrations..."
npx prisma migrate deploy

if [ "$SEED_DATABASE" = "true" ]; then
  echo "Seeding demo data..."
  npx prisma db seed || echo "Seed skipped or failed (continuing)"
fi

echo ""
echo "=========================================="
echo "  Motor de Reservas — demo ready"
echo "=========================================="
echo "  App:         http://localhost:3000"
echo "  Login staff: http://localhost:3000/login"
echo "  Widget:      http://localhost:3000/book/la-trattoria-demo"
echo "  Marketplace: http://localhost:3000/explore"
echo ""
echo "  Staff:    owner@demo.com / demo1234"
echo "  Comensal: diner@demo.com / demo1234"
echo "  Promo:    DEMO10"
echo "=========================================="
echo ""

exec node server.js
