import {
  ROOT,
  checkNodeVersion,
  ensureEnvFile,
  fillEmptySecrets,
  log,
  printDemoInfo,
  run,
} from "./bootstrap-env.mjs";

checkNodeVersion();

log("Setting up Motor de Reservas (local, without Docker)...\n");

const envPath = ensureEnvFile();
fillEmptySecrets(envPath);

if (!process.env.SKIP_INSTALL) {
  run("npm install");
}

try {
  run("npx prisma migrate deploy");
} catch {
  log("migrate deploy failed — trying migrate dev for a fresh database...");
  run("npx prisma migrate dev --name init");
}

run("npx prisma db seed");

printDemoInfo();
log("Run `npm run dev` to start the development server.");
