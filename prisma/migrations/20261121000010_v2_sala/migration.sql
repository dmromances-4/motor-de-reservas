-- CreateEnum
CREATE TYPE "FloorElementKind" AS ENUM ('WALL', 'BAR', 'DOOR', 'COLUMN', 'PLANT', 'LABEL');

-- CreateTable
CREATE TABLE "FloorElement" (
    "id" TEXT NOT NULL,
    "zoneId" TEXT NOT NULL,
    "kind" "FloorElementKind" NOT NULL,
    "label" TEXT,
    "posX" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "posY" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "width" DOUBLE PRECISION NOT NULL DEFAULT 80,
    "height" DOUBLE PRECISION NOT NULL DEFAULT 20,
    "rotation" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "FloorElement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TableCombination" (
    "id" TEXT NOT NULL,
    "zoneId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "minCapacity" INTEGER NOT NULL DEFAULT 1,
    "maxCapacity" INTEGER NOT NULL,
    "tableIds" TEXT[],

    CONSTRAINT "TableCombination_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FloorElement_zoneId_idx" ON "FloorElement"("zoneId");

-- CreateIndex
CREATE INDEX "TableCombination_zoneId_idx" ON "TableCombination"("zoneId");

-- AddForeignKey
ALTER TABLE "FloorElement" ADD CONSTRAINT "FloorElement_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "Zone"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TableCombination" ADD CONSTRAINT "TableCombination_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "Zone"("id") ON DELETE CASCADE ON UPDATE CASCADE;
