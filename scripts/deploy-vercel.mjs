import { existsSync } from "node:fs";
import { join } from "node:path";
import { execSync } from "node:child_process";
import {
  ROOT,
  checkNodeVersion,
  commandExists,
  fail,
  log,
  parseEnvFile,
  printDemoInfo,
  run,
} from "./bootstrap-env.mjs";

checkNodeVersion();

const vercelProjectFile = join(ROOT, ".vercel", "project.json");
const envProductionFile = join(ROOT, ".env.production.local");

log("Deploying Motor de Reservas to Vercel...\n");

const vercelCmd = commandExists("vercel") ? "vercel" : "npx vercel";

if (!existsSync(vercelProjectFile)) {
  log("Project not linked to Vercel yet.");
  log("Run the interactive link flow (accept defaults or pick your project):\n");
  run(`${vercelCmd} link`);
}

log("Pulling production environment variables...");
run(`${vercelCmd} env pull ${envProductionFile} --environment=production --yes`);

const env = parseEnvFile(envProductionFile);

const required = ["DATABASE_URL", "AUTH_SECRET"];
const missing = required.filter((key) => !env[key] || env[key].length === 0);

if (missing.length > 0) {
  fail(
    `Missing production env vars in Vercel: ${missing.join(", ")}\n` +
      "Add them in the Vercel Dashboard → Settings → Environment Variables, then run npm run deploy again.\n" +
      "Minimum required: DATABASE_URL, AUTH_SECRET, AUTH_URL, CRON_SECRET",
  );
}

if (!env.AUTH_URL) {
  log(
    "Warning: AUTH_URL is not set in production. Stripe checkout and emails may use wrong URLs.",
  );
  log("After deploy, set AUTH_URL to your production domain:\n");
  log("  vercel env add AUTH_URL production\n");
}

if (!env.CRON_SECRET) {
  log(
    "Warning: CRON_SECRET is not set. Vercel crons will not authenticate reminder/campaign endpoints.",
  );
}

process.env.DATABASE_URL = env.DATABASE_URL;

log("Applying database migrations to production...");
run("npx prisma migrate deploy");

log("Building and deploying to Vercel production...");
let deployOutput = "";
try {
  deployOutput = execSync(`${vercelCmd} deploy --prod --yes`, {
    cwd: ROOT,
    encoding: "utf8",
    stdio: ["inherit", "pipe", "inherit"],
  });
} catch (error) {
  if (error.stdout) deployOutput = error.stdout;
  throw error;
}

const urlMatch = deployOutput.match(/https:\/\/[^\s]+/);
const productionUrl = urlMatch ? urlMatch[0].replace(/[)\],]+$/, "") : env.AUTH_URL;

log("");
log("==========================================");
log("  Deploy complete");
log("==========================================");
if (productionUrl) {
  log(`  URL: ${productionUrl}`);
  printDemoInfo(productionUrl);
}

log("Post-deploy checklist:");
log("  1. Set AUTH_URL to your production domain if not done yet");
log("  2. Configure Stripe webhook → /api/webhooks/stripe");
log("  3. Optional: RESEND_API_KEY, TWILIO_*, STRIPE_* in Vercel env");
log("  4. Demo seed is NOT run in production — use npm run db:seed only on staging");
log("  5. Vercel crons (vercel.json) run reminders and campaigns hourly");
log("");
