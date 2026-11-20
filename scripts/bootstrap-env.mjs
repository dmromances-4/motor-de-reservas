import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const __dirname = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(__dirname, "..");

export function log(message) {
  console.log(message);
}

export function fail(message) {
  console.error(`\nError: ${message}\n`);
  process.exit(1);
}

export function run(command, options = {}) {
  log(`> ${command}`);
  execSync(command, {
    cwd: ROOT,
    stdio: "inherit",
    ...options,
  });
}

export function checkNodeVersion() {
  const major = Number(process.versions.node.split(".")[0]);
  if (major < 20) {
    fail("Node.js 20+ is required");
  }
}

export function generateSecret() {
  return randomBytes(32).toString("base64");
}

export function ensureEnvFile() {
  const envPath = join(ROOT, ".env");
  const examplePath = join(ROOT, ".env.example");

  if (!existsSync(envPath)) {
    if (!existsSync(examplePath)) {
      fail(".env.example not found");
    }
    copyFileSync(examplePath, envPath);
    log("Created .env from .env.example");
  }

  return envPath;
}

export function fillEmptySecrets(envPath) {
  let content = readFileSync(envPath, "utf8");
  let changed = false;

  const replacements = [
    {
      key: "AUTH_SECRET",
      pattern: /^AUTH_SECRET=.*$/m,
      placeholder: 'AUTH_SECRET="generate-with-openssl-rand-base64-32"',
      emptyValues: ["", '""', 'generate-with-openssl-rand-base64-32'],
    },
    {
      key: "CRON_SECRET",
      pattern: /^CRON_SECRET=.*$/m,
      placeholder: 'CRON_SECRET="dev-cron-secret"',
      emptyValues: ["", '""', "dev-cron-secret"],
    },
  ];

  for (const { key, pattern, placeholder, emptyValues } of replacements) {
    const match = content.match(pattern);
    if (!match) continue;

    const rawValue = match[0].split("=")[1]?.replace(/^"|"$/g, "") ?? "";
    if (emptyValues.includes(rawValue) || emptyValues.includes(match[0])) {
      const secret = generateSecret();
      content = content.replace(pattern, `${key}="${secret}"`);
      changed = true;
      log(`Generated ${key}`);
    }
  }

  if (changed) {
    writeFileSync(envPath, content);
  }
}

export function printDemoInfo(baseUrl = "http://localhost:3000") {
  log("");
  log("==========================================");
  log("  Motor de Reservas — ready");
  log("==========================================");
  log(`  App:         ${baseUrl}`);
  log(`  Login staff: ${baseUrl}/login`);
  log(`  Widget:      ${baseUrl}/book/la-trattoria-demo`);
  log(`  Marketplace: ${baseUrl}/explore`);
  log("");
  log("  Staff:    owner@demo.com / demo1234");
  log("  Comensal: diner@demo.com / demo1234");
  log("  Promo:    DEMO10");
  log("==========================================");
  log("");
}

export function commandExists(command) {
  try {
    execSync(`command -v ${command}`, { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

export function parseEnvFile(filePath) {
  if (!existsSync(filePath)) return {};

  const vars = {};
  for (const line of readFileSync(filePath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx);
    let value = trimmed.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    vars[key] = value;
  }
  return vars;
}
