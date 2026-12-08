-- Aceptación de las Condiciones del servicio y del contrato de encargo del
-- tratamiento en el alta de restaurantes (fecha + versión).

-- AlterTable
ALTER TABLE "User" ADD COLUMN "legalAcceptedAt" TIMESTAMP(3),
ADD COLUMN "legalVersion" TEXT;
