import pg from "pg";

const { Client } = pg;

const databaseUrl = process.env.DATABASE_URL;
const maxAttempts = Number(process.env.DB_WAIT_ATTEMPTS ?? 30);
const delayMs = Number(process.env.DB_WAIT_DELAY_MS ?? 2000);

if (!databaseUrl) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

async function waitForDatabase() {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const client = new Client({ connectionString: databaseUrl });
    try {
      await client.connect();
      await client.query("SELECT 1");
      await client.end();
      console.log("Database is ready");
      return;
    } catch (error) {
      await client.end().catch(() => undefined);
      console.log(
        `Waiting for database (${attempt}/${maxAttempts})...`,
      );
      if (attempt === maxAttempts) {
        console.error("Database not ready:", error);
        process.exit(1);
      }
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

await waitForDatabase();
