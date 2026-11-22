-- Dashboard V2: "últimas reservas entrantes" ordena por fecha de creación.
CREATE INDEX "Reservation_venueId_createdAt_idx" ON "Reservation"("venueId", "createdAt");
