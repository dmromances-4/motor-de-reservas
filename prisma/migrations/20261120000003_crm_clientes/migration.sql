-- CRM de clientes: etiquetas por local, consentimiento de comunicaciones,
-- empresa y índice para contadores de reservas/no shows calculados.
-- Generado con `prisma migrate diff` y reordenado para migrar Guest.tags
-- (text[]) al nuevo modelo GuestTag/GuestTagAssignment antes de borrar la columna.

-- CreateEnum
CREATE TYPE "ConsentSource" AS ENUM ('MANUAL', 'IMPORT', 'BOOKING', 'GUEST');

-- AlterTable
ALTER TABLE "Guest" ADD COLUMN     "company" TEXT,
ADD COLUMN     "marketingConsentAt" TIMESTAMP(3),
ADD COLUMN     "marketingConsentSource" "ConsentSource";

-- CreateTable
CREATE TABLE "GuestTag" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#64748b',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GuestTag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GuestTagAssignment" (
    "guestId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GuestTagAssignment_pkey" PRIMARY KEY ("guestId","tagId")
);

-- CreateIndex
CREATE INDEX "GuestTag_venueId_idx" ON "GuestTag"("venueId");

-- CreateIndex
CREATE UNIQUE INDEX "GuestTag_venueId_name_key" ON "GuestTag"("venueId", "name");

-- CreateIndex
CREATE INDEX "GuestTagAssignment_tagId_idx" ON "GuestTagAssignment"("tagId");

-- CreateIndex
CREATE INDEX "Reservation_guestId_status_idx" ON "Reservation"("guestId", "status");

-- AddForeignKey
ALTER TABLE "GuestTag" ADD CONSTRAINT "GuestTag_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuestTagAssignment" ADD CONSTRAINT "GuestTagAssignment_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "Guest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuestTagAssignment" ADD CONSTRAINT "GuestTagAssignment_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "GuestTag"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Migración de datos: Guest.tags (text[]) -> GuestTag + GuestTagAssignment.
-- Una etiqueta por (local, nombre recortado); se ignoran cadenas vacías.
INSERT INTO "GuestTag" ("id", "venueId", "name", "updatedAt")
SELECT gen_random_uuid()::text, t."venueId", t."name", CURRENT_TIMESTAMP
FROM (
    SELECT DISTINCT g."venueId", btrim(tag) AS "name"
    FROM "Guest" g, unnest(g."tags") AS tag
    WHERE btrim(tag) <> ''
) t;

INSERT INTO "GuestTagAssignment" ("guestId", "tagId")
SELECT DISTINCT g."id", gt."id"
FROM "Guest" g
CROSS JOIN LATERAL unnest(g."tags") AS tag
JOIN "GuestTag" gt ON gt."venueId" = g."venueId" AND gt."name" = btrim(tag)
WHERE btrim(tag) <> '';

-- AlterTable (tras migrar los datos)
ALTER TABLE "Guest" DROP COLUMN "tags";
