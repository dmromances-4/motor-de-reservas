#!/usr/bin/env node
/**
 * Genera un par de claves VAPID para Web Push.
 * Uso: npm run push:vapid  (o node scripts/generate-vapid-keys.mjs [mailto:tu@email])
 * Copia las líneas resultantes al .env del servidor. No cambies las claves
 * en producción salvo necesidad: invalidan todas las suscripciones existentes.
 */
import webpush from "web-push";

const subject = process.argv[2] ?? "mailto:admin@example.com";
const { publicKey, privateKey } = webpush.generateVAPIDKeys();

console.log(`VAPID_PUBLIC_KEY="${publicKey}"`);
console.log(`VAPID_PRIVATE_KEY="${privateKey}"`);
console.log(`VAPID_SUBJECT="${subject}"`);
