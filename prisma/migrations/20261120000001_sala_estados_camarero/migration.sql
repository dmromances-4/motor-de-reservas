-- Sala: estados finos de reserva + camarero asignado ("Atendido por").
-- Requiere PostgreSQL >= 12 (ADD VALUE dentro de transacción). Los nuevos valores
-- NO se usan en esta migración (Postgres no permite usarlos hasta el COMMIT).

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ReservationStatus" ADD VALUE 'GROUP_REQUESTED';
ALTER TYPE "ReservationStatus" ADD VALUE 'ARRIVED';
ALTER TYPE "ReservationStatus" ADD VALUE 'LATE';
ALTER TYPE "ReservationStatus" ADD VALUE 'RELEASED';

-- AlterTable
ALTER TABLE "Venue" ADD COLUMN     "groupRequestMinPartySize" INTEGER;

-- AlterTable
ALTER TABLE "Reservation" ADD COLUMN     "servedById" TEXT;

-- CreateIndex
CREATE INDEX "Reservation_servedById_idx" ON "Reservation"("servedById");

-- AddForeignKey
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_servedById_fkey" FOREIGN KEY ("servedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

