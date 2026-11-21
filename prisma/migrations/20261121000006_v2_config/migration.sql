-- v2 config: horarios/excepciones, reglas de disponibilidad, políticas y garantías, widget.
-- Solo añade columnas con valor por defecto y una tabla nueva; el único cambio
-- destructivo es quitar el índice único (venueId, date) de ClosureException para
-- permitir varias excepciones el mismo día (p. ej. cierre de comida + evento de cena).

-- DropIndex
DROP INDEX "ClosureException_venueId_date_key";

-- AlterTable
ALTER TABLE "ClosureException" ADD COLUMN     "closeTime" TEXT,
ADD COLUMN     "closesOnline" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "lastBookingTime" TEXT,
ADD COLUMN     "openTime" TEXT,
ADD COLUMN     "serviceId" TEXT,
ADD COLUMN     "type" TEXT NOT NULL DEFAULT 'CLOSED';

-- AlterTable
ALTER TABLE "Reservation" ADD COLUMN     "noShowChargeCents" INTEGER,
ADD COLUMN     "occasion" TEXT,
ADD COLUMN     "stripeCustomerId" TEXT,
ADD COLUMN     "stripePaymentMethodId" TEXT;

-- AlterTable
ALTER TABLE "Service" ADD COLUMN     "color" TEXT,
ADD COLUMN     "maxCoversPerService" INTEGER,
ADD COLUMN     "maxCoversPerSlot" INTEGER,
ADD COLUMN     "maxReservationsPerSlot" INTEGER,
ADD COLUMN     "slotIntervalMinutes" INTEGER;

-- AlterTable
ALTER TABLE "ServiceSchedule" ADD COLUMN     "lastBookingTime" TEXT;

-- AlterTable
ALTER TABLE "Table" ADD COLUMN     "onlineBookable" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Venue" ADD COLUMN     "depositPerPersonCents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "durationRules" JSONB,
ADD COLUMN     "facebookUrl" TEXT,
ADD COLUMN     "guaranteeDates" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "guaranteeMinPartySize" INTEGER,
ADD COLUMN     "guaranteeMode" TEXT NOT NULL DEFAULT 'NONE',
ADD COLUMN     "maxAdvanceDays" INTEGER NOT NULL DEFAULT 90,
ADD COLUMN     "maxOnlinePartySize" INTEGER,
ADD COLUMN     "minAdvanceMinutes" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "noShowFeeCents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "termsText" TEXT,
ADD COLUMN     "waitlistEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "walkInReservedCovers" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "websiteUrl" TEXT;

-- CreateTable
CREATE TABLE "VenueWidgetSettings" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "buttonTextColor" TEXT NOT NULL DEFAULT '#ffffff',
    "backgroundColor" TEXT NOT NULL DEFAULT '#ffffff',
    "textColor" TEXT NOT NULL DEFAULT '#1f2937',
    "borderRadius" INTEGER NOT NULL DEFAULT 12,
    "fontFamily" TEXT NOT NULL DEFAULT 'system',
    "defaultLanguage" TEXT NOT NULL DEFAULT 'es',
    "welcomeMessage" TEXT,
    "phoneRequired" BOOLEAN NOT NULL DEFAULT false,
    "askAllergies" BOOLEAN NOT NULL DEFAULT true,
    "askOccasion" BOOLEAN NOT NULL DEFAULT false,
    "askNotes" BOOLEAN NOT NULL DEFAULT true,
    "askPromoCode" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VenueWidgetSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VenueWidgetSettings_venueId_key" ON "VenueWidgetSettings"("venueId");

-- CreateIndex
CREATE INDEX "ClosureException_venueId_date_idx" ON "ClosureException"("venueId", "date");

-- AddForeignKey
ALTER TABLE "ClosureException" ADD CONSTRAINT "ClosureException_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VenueWidgetSettings" ADD CONSTRAINT "VenueWidgetSettings_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

