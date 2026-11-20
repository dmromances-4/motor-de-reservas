#!/usr/bin/env node
/**
 * Backfill latitude/longitude/postalCode/googlePlaceId for venues missing coords.
 * Uses Google Geocoding API when GOOGLE_MAPS_API_KEY is set; otherwise skips.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";

const apiKey = process.env.GOOGLE_MAPS_API_KEY ?? "";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });

async function geocodeAddress(address) {
  if (!apiKey || !address?.trim()) return null;
  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("address", address);
  url.searchParams.set("key", apiKey);
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = await res.json();
  const first = data.results?.[0];
  if (data.status !== "OK" || !first) return null;
  const postal = first.address_components?.find((c) =>
    c.types.includes("postal_code"),
  )?.long_name;
  return {
    latitude: first.geometry.location.lat,
    longitude: first.geometry.location.lng,
    postalCode: postal ?? null,
    googlePlaceId: first.place_id ?? null,
  };
}

async function main() {
  if (!apiKey) {
    console.log(
      "GOOGLE_MAPS_API_KEY not set — skipping geocode. Seed coords are used instead.",
    );
    return;
  }

  const venues = await prisma.venue.findMany({
    where: { latitude: null },
    select: { id: true, name: true, address: true, city: true },
  });

  console.log(`Geocoding ${venues.length} venues...`);
  let updated = 0;

  for (const venue of venues) {
    const query = [venue.address, venue.city].filter(Boolean).join(", ");
    const result = await geocodeAddress(query);
    if (!result) {
      console.warn(`  skip: ${venue.name} (${query})`);
      continue;
    }
    await prisma.venue.update({
      where: { id: venue.id },
      data: result,
    });
    updated++;
    console.log(`  ok: ${venue.name}`);
    await new Promise((r) => setTimeout(r, 200));
  }

  console.log(`Done. Updated ${updated}/${venues.length} venues.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
