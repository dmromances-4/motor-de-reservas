#!/bin/sh
# Llama a un endpoint de cron de la app (equivalente a vercel.json en el homelab).
# Uso: deploy/homelab/cron.sh reminders|reconfirmations|campaigns
# crontab de ejemplo:
#   0 * * * *  /srv/data/apps/motor-de-reservas/deploy/homelab/cron.sh reminders
#   30 * * * * /srv/data/apps/motor-de-reservas/deploy/homelab/cron.sh reconfirmations
set -eu
JOB="$1"
DIR="$(cd "$(dirname "$0")/../.." && pwd)"
SECRET="$(grep '^CRON_SECRET=' "$DIR/.env" | cut -d= -f2- | tr -d '"')"
curl -fsS --max-time 120 -H "Authorization: Bearer $SECRET" \
  "http://127.0.0.1:3300/api/cron/$JOB" > /dev/null
