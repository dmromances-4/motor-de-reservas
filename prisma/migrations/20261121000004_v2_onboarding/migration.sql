-- v2 onboarding: asistente de alta, checklist "Primeros pasos" y ventana de reserva online.
-- Solo añade columnas con valor por defecto y una tabla nueva: no toca datos existentes.
-- AlterTable
ALTER TABLE "Venue" ADD COLUMN     "maxAdvanceDays" INTEGER,
ADD COLUMN     "minAdvanceMinutes" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "VenueOnboarding" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "currentStep" TEXT NOT NULL DEFAULT 'google',
    "completedSteps" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "draft" JSONB,
    "completedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "pendingOwnerEmail" TEXT,
    "checklistDone" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "checklistDismissedAt" TIMESTAMP(3),
    "sampleData" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VenueOnboarding_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VenueOnboarding_venueId_key" ON "VenueOnboarding"("venueId");

-- CreateIndex
CREATE INDEX "VenueOnboarding_pendingOwnerEmail_idx" ON "VenueOnboarding"("pendingOwnerEmail");

-- AddForeignKey
ALTER TABLE "VenueOnboarding" ADD CONSTRAINT "VenueOnboarding_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

