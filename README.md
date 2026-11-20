# Motor de Reservas

Plataforma SaaS de reservas para restaurantes inspirada en CoverManager, SevenRooms, OpenTable y TheFork. Incluye marketplace B2C con pagos Stripe, reseñas y fidelización.

## Stack

- Next.js 16 + TypeScript
- PostgreSQL + Prisma 7
- NextAuth (credenciales)
- Tailwind CSS
- Resend (emails)
- Stripe (depósitos marketplace)

## Requisitos

- Node.js 20+
- Docker (recomendado para demo local) o PostgreSQL local
- Cuenta Vercel + Postgres gestionado (solo para producción)
- Cuenta Stripe (opcional, test mode para depósitos)

## Inicio rápido (un solo comando)

### Demo local con Docker (recomendado)

Levanta Postgres, aplica migraciones, carga datos demo y arranca la app:

```bash
npm run up
```

En segundo plano: `npm run up:detach`. Para parar y borrar datos: `npm run down`.

### Producción en Vercel

Primera vez — añade en el Dashboard de Vercel (entorno Production):

- `DATABASE_URL` — Postgres (Neon, Supabase, Vercel Postgres, etc.)
- `AUTH_SECRET` — `openssl rand -base64 32`
- `AUTH_URL` — URL de producción (p. ej. `https://tu-app.vercel.app`)
- `CRON_SECRET` — secreto para recordatorios y campañas

Luego:

```bash
npm run deploy
```

El script enlaza el proyecto (si hace falta), migra la BD y despliega. Los crons están en `vercel.json`.

### Setup local sin Docker

Si ya tienes Postgres y prefieres desarrollo con hot-reload:

```bash
npm run setup   # crea .env, migra, seed
npm run dev
```

Credenciales demo:
- **Staff:** `owner@demo.com` / `demo1234`
- **Comensal:** `diner@demo.com` / `demo1234`
- **Widget:** http://localhost:3000/book/la-trattoria-demo
- **Marketplace:** http://localhost:3000/explore
- **Promo:** `DEMO10`

## Configuración avanzada

<details>
<summary>Stripe, migraciones manuales y desarrollo sin seed</summary>

**Stripe (depósitos marketplace):** añade claves de test en `.env` y reenvía webhooks:

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

Tarjeta de prueba: `4242 4242 4242 4242`.

**Migración desde BD antigua** (modelo `Restaurant` vía `db push`):

```bash
npx prisma db execute --file prisma/migrations/20250608120000_venue_model/migration.sql
npx prisma migrate resolve --applied 20250608000000_init
npx prisma migrate resolve --applied 20250608120000_venue_model
```

**Prisma Dev** (Postgres embebido): `npx prisma dev -d -n motor-reservas`

**Tests:** `npm test` y `npm run build`

</details>

## Rutas principales

| Área | Rutas |
|------|-------|
| Panel restaurante | `/login` → `/dashboard` |
| Widget embebible | `/book/[slug]` |
| Marketplace | `/explore`, `/venues/[slug]` |
| Cuenta comensal | `/account`, `/account/reservations`, `/account/favorites`, `/account/loyalty` |
| Comisiones owner | `/dashboard/commissions` |
| Mapa de mesas | `/dashboard/floor-plan`, pestaña Mapa en `/dashboard/host` |
| CRM / segmentos | `/dashboard/guests/[id]`, `/dashboard/segments` |
| Campañas / descuentos | `/dashboard/campaigns`, `/dashboard/promos` |
| Hub integraciones | `/dashboard/integrations` — catálogo, filtro, métricas, Perfil/Compartir, TPV |

## Widget embebible

```html
<script
  src="https://tu-dominio.com/widget.js"
  data-venue="la-trattoria-demo"
></script>
```

`data-restaurant` sigue funcionando como alias legacy.

Opcional: `data-base-url="https://tu-dominio.com"` si el script se sirve desde otro origen.

## API principal

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/availability?slug=&date=&partySize=` | Slots disponibles |
| POST | `/api/reservations` | Crear reserva |
| PATCH | `/api/reservations/:id` | Actualizar estado |
| GET | `/api/venues/:slug/public` | Datos públicos widget |
| GET | `/api/marketplace/search` | Búsqueda marketplace |
| GET | `/api/marketplace/venues/[slug]` | Ficha pública |
| POST | `/api/marketplace/checkout` | Iniciar pago depósito Stripe |
| POST | `/api/webhooks/stripe` | Confirmar pago y crear reserva |
| POST | `/api/marketplace/reviews` | Crear reseña post-visita |
| GET/POST/DELETE | `/api/account/favorites` | Favoritos comensal |
| GET | `/api/account/reservations` | Historial comensal |

## Flujo pago marketplace

1. Comensal reserva en `/venues/[slug]` con depósito configurado
2. `POST /api/marketplace/checkout` crea sesión Stripe Checkout
3. Tras pago, webhook `checkout.session.completed` valida slot y crea reserva `MARKETPLACE`
4. Se registra `commissionAmountCents` según `marketplaceCommissionBps` del local

## Modelo Venue y taxonomía

El modelo principal es `Venue` (antes `Restaurant`). Perfil marketplace editable por pestañas en `/dashboard/settings`:

- **Identidad:** tipos de establecimiento, cocinas, platos estrella (máx. 5)
- **Ambiente:** ideal para, características, barrio
- **Precios:** ticket medio (`averageTicketRange`: &lt;15€, 15–30€, 30–50€, +50€), menú del día
- **Galardones:** Macarfi, Michelin, Soles Repsol, 50 Best, etc.
- **Links:** Instagram, TripAdvisor, TheFork, TikTok
- **Preferencias:** dietas, accesibilidad, mascotas/niños, pagos, eventos + dress code

La taxonomía vive en `src/domain/venue/taxonomy.ts` (fuente única para dashboard, ficha y filtros `/explore`).

## Emails y recordatorios

En desarrollo, sin `RESEND_API_KEY`, los emails se imprimen en consola.

```bash
curl -H "Authorization: Bearer $CRON_SECRET" \
  http://localhost:3000/api/cron/reminders

curl -H "Authorization: Bearer $CRON_SECRET" \
  http://localhost:3000/api/cron/campaigns
```

Campañas SMS/WhatsApp requieren `TWILIO_*` en `.env`. Sin credenciales, los envíos se registran en consola (dev).

Código promo demo: `DEMO10` en el widget de reserva.

## Scripts

| Script | Descripción |
|--------|-------------|
| `npm run up` | Demo completa con Docker (Postgres + app + seed) |
| `npm run up:detach` | Igual que `up`, en segundo plano |
| `npm run down` | Para Docker y borra volúmenes |
| `npm run setup` | Setup local sin Docker (env + migrate + seed) |
| `npm run deploy` | Deploy producción en Vercel |
| `npm run dev` | Servidor desarrollo |
| `npm run build` | Build producción |
| `npm test` | Tests unitarios |
| `npm run db:deploy` | Migraciones en producción |
| `npm run db:seed` | Datos demo |
| `npm run db:push` | Sincronizar schema |
| `npm run db:geocode` | Backfill lat/lng de venues (requiere `GOOGLE_MAPS_API_KEY`) |

## Notificaciones push del equipo

Web Push estándar (VAPID) para avisar al móvil/PC del encargado de nuevas reservas, cancelaciones del cliente, solicitudes pendientes de validar y modificaciones.

1. `npm run push:vapid -- mailto:tu@email` y copia `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` y `VAPID_SUBJECT` al `.env` (se leen en tiempo de ejecución; sin ellas el push queda desactivado sin errores).
2. En el dashboard, botón **Notificaciones push** de la cabecera → *Activar en este dispositivo*. Desde el mismo menú se eligen los eventos y se envía una prueba.
3. iPhone/iPad (iOS 16.4+): primero *Compartir → Añadir a pantalla de inicio* y abrir la app desde el icono; Android y escritorio funcionan desde el navegador.

Código: `src/domain/push/` (envío, preferencias, limpieza de suscripciones 404/410), `public/sw.js` (service worker) y `src/app/manifest.ts`. Los iconos de la PWA se regeneran con `npm run pwa:icons`.

## Documentación

| Documento | Contenido |
|-----------|-----------|
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Motor, marketplace, operaciones (Fases 1–3+) |
| [`docs/SKILLS-AND-ARCHITECTURE.md`](docs/SKILLS-AND-ARCHITECTURE.md) | **Mapa de arquitectura + skills recomendados** por fase y dominio |
| [`docs/AI-AGENT-ROADMAP.md`](docs/AI-AGENT-ROADMAP.md) | Agente IA (Fases 0–7): voz, chat, CRM predictivo, yield |

### Skills recomendados (instalar con espacio en disco)

```bash
npx skills add vercel-labs/next-skills --skill next-best-practices -a cursor -y
npx skills add vercel-labs/agent-skills --skill react-best-practices -g -a cursor -y
npx skills find ai agent    # antes de Fase 0 del agente
```

Plugins Cursor ya útiles: **Vercel** (`nextjs`, `ai-sdk`), **Prisma**, **Twilio**. Detalle en `docs/SKILLS-AND-ARCHITECTURE.md`.
