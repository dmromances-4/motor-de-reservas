// Creates or updates a super-admin STAFF user (no venue, no demo data).
// Usage (inside the app container):
//   ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/create-admin.mjs
import pg from "pg";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;
const name = process.env.ADMIN_NAME ?? "Admin";
if (!email || !password) {
  console.error("ADMIN_EMAIL and ADMIN_PASSWORD are required");
  process.exit(1);
}
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const hash = await bcrypt.hash(password, 10);
const id = "c" + randomBytes(12).toString("hex");
await client.query(
  `INSERT INTO "User" (id, email, name, "passwordHash", "accountType", "isSuperAdmin", "createdAt", "updatedAt")
   VALUES ($1, $2, $3, $4, 'STAFF', true, now(), now())
   ON CONFLICT (email) DO UPDATE SET "passwordHash" = EXCLUDED."passwordHash", "isSuperAdmin" = true, "updatedAt" = now()`,
  [id, email, name, hash],
);
await client.end();
console.log(`Admin ready: ${email}`);
