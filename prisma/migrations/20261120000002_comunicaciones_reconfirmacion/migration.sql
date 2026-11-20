-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'RECEIVED';
ALTER TYPE "NotificationType" ADD VALUE 'GROUP_REQUEST';
ALTER TYPE "NotificationType" ADD VALUE 'VALIDATED';
ALTER TYPE "NotificationType" ADD VALUE 'MODIFIED';
ALTER TYPE "NotificationType" ADD VALUE 'RECONFIRMATION_REQUEST';
ALTER TYPE "NotificationType" ADD VALUE 'RECONFIRMED';
ALTER TYPE "NotificationType" ADD VALUE 'NO_SHOW';

-- AlterTable
ALTER TABLE "Reservation" ADD COLUMN     "reconfirmedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "VenueEmailTemplate" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "subject" TEXT,
    "body" TEXT,
    "imageUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VenueEmailTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VenueCommunicationSettings" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "requiresManualValidation" BOOLEAN NOT NULL DEFAULT false,
    "groupRequestMinPartySize" INTEGER,
    "reconfirmationEnabled" BOOLEAN NOT NULL DEFAULT false,
    "reconfirmationDaysBefore" INTEGER NOT NULL DEFAULT 2,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VenueCommunicationSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VenueEmailTemplate_venueId_type_key" ON "VenueEmailTemplate"("venueId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "VenueCommunicationSettings_venueId_key" ON "VenueCommunicationSettings"("venueId");

-- AddForeignKey
ALTER TABLE "VenueEmailTemplate" ADD CONSTRAINT "VenueEmailTemplate_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VenueCommunicationSettings" ADD CONSTRAINT "VenueCommunicationSettings_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE CASCADE ON UPDATE CASCADE;
