-- AlterTable
ALTER TABLE "Guest" ADD COLUMN     "anniversary" DATE,
ADD COLUMN     "anonymizedAt" TIMESTAMP(3),
ADD COLUMN     "birthday" DATE,
ADD COLUMN     "isVip" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "preferences" JSONB,
ADD COLUMN     "statsSyncedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "GuestNote" ADD COLUMN     "pinned" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "GuestTag" ADD COLUMN     "autoConfig" JSONB,
ADD COLUMN     "autoRule" TEXT;

-- AlterTable
ALTER TABLE "GuestTagAssignment" ADD COLUMN     "reason" TEXT,
ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'MANUAL';

-- CreateTable
CREATE TABLE "GuestEvent" (
    "id" TEXT NOT NULL,
    "guestId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "data" JSONB,
    "actorName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GuestEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GuestDuplicateDismissal" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "guestAId" TEXT NOT NULL,
    "guestBId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GuestDuplicateDismissal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GuestEvent_guestId_createdAt_idx" ON "GuestEvent"("guestId", "createdAt");

-- CreateIndex
CREATE INDEX "GuestDuplicateDismissal_venueId_idx" ON "GuestDuplicateDismissal"("venueId");

-- CreateIndex
CREATE UNIQUE INDEX "GuestDuplicateDismissal_guestAId_guestBId_key" ON "GuestDuplicateDismissal"("guestAId", "guestBId");

-- CreateIndex
CREATE INDEX "Guest_venueId_lastVisitAt_idx" ON "Guest"("venueId", "lastVisitAt");

-- CreateIndex
CREATE UNIQUE INDEX "GuestTag_venueId_autoRule_key" ON "GuestTag"("venueId", "autoRule");

-- AddForeignKey
ALTER TABLE "GuestEvent" ADD CONSTRAINT "GuestEvent_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "Guest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuestDuplicateDismissal" ADD CONSTRAINT "GuestDuplicateDismissal_guestAId_fkey" FOREIGN KEY ("guestAId") REFERENCES "Guest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuestDuplicateDismissal" ADD CONSTRAINT "GuestDuplicateDismissal_guestBId_fkey" FOREIGN KEY ("guestBId") REFERENCES "Guest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

