# Arquitectura — Motor de Reservas

## Stack

- **Next.js 16** (App Router) + TypeScript
- **PostgreSQL** + Prisma ORM 7 (driver adapter `@prisma/adapter-pg`)
- **NextAuth v5** — autenticación por credenciales, roles multi-tenant + cuenta comensal (`DINER`)
- **Resend** — emails transaccionales y campañas (fallback a consola en dev)
- **Twilio** — SMS y WhatsApp para campañas (mock/log en dev sin credenciales)
- **Stripe** — depósitos marketplace vía Checkout + webhooks
- **Square / Holded** — capa TPV abstracta con adaptadores por venue
- **Vitest** — tests de dominio

## Capas

```
src/app/          → UI + API Route Handlers
src/domain/       → Lógica de negocio (availability, reservas, marketplace, pagos)
src/lib/          → Infra (prisma, auth, validaciones)
src/components/   → UI reutilizable
prisma/           → Schema, migraciones, seed
```

## Motor de disponibilidad

El núcleo está en `src/domain/availability/engine.ts`.

### Anti-overbooking

Al confirmar reserva (`createReservation` / webhook Stripe):

1. `prisma.$transaction`
2. `buildAvailabilityInput` con cliente transaccional `tx`
3. `validateSlotAvailable` antes de insertar
4. Si no disponible → error `SLOT_UNAVAILABLE` (HTTP 409)

## Flujo widget (B2B)

```
Comensal → /book/[slug]
         → GET /api/venues/[slug]/public
         → GET /api/availability?slug&date&partySize
         → POST /api/reservations (source: WIDGET)
         → Email confirmación
```

## Marketplace B2C (Fase 2)

### Descubrimiento

- `src/domain/marketplace/search-service.ts` — filtra `isListedOnMarketplace`, ciudad, `cuisineTypes`, `averageTicketRange`, `awardBadges`, `establishmentTypes`, `idealFor`, `preferenceTags`, `dressCode`; opcionalmente disponibilidad
- Páginas: `/explore`, `/venues/[slug]` con metadata SEO y `sitemap.ts`
- Redirects 308: `/restaurants/*` → `/venues/*` (middleware)

### Cuenta comensal

- `User.accountType: DINER` — sin memberships de venue
- Rutas `/account/*` protegidas en middleware
- Favoritos (`Favorite`), historial (`dinerUserId` en reservas), puntos loyalty

### Pagos Stripe

```
Comensal → /venues/[slug] (BookingWidget source=MARKETPLACE)
         → POST /api/marketplace/checkout
         → Stripe Checkout
         → POST /api/webhooks/stripe (checkout.session.completed)
         → createMarketplaceReservation (tx + re-validación slot)
         → commissionAmountCents calculada
```

Servicios:
- `src/domain/payments/stripe-service.ts` — sesión checkout y webhook
- `src/domain/payments/commission.ts` — `calculateCommission(depositCents, bps)`

Variables: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`

Local:

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

### Reseñas y fidelización

- `review-service.ts` — solo reservas `COMPLETED` + `MARKETPLACE` del comensal; actualiza `averageRating` / `reviewCount`
- `loyalty-service.ts` — +100 puntos idempotente al completar visita marketplace

### Panel venue (staff)

- Settings por pestañas (`VenueSettingsTabs`): operación, identidad, ambiente, precios, galardones, links, preferencias
- Taxonomía centralizada en `src/domain/venue/taxonomy.ts` — validación Zod en `src/lib/validations`
- `/dashboard/commissions` — reservas `MARKETPLACE` con comisiones y depósitos

### Modelo Venue (Prisma)

| Área | Campos |
|------|--------|
| Identidad | `establishmentTypes[]`, `cuisineTypes[]`, `signatureDishes[]` (máx. 5) |
| Ambiente | `idealFor[]`, `venueFeatures[]`, `neighborhood` |
| Precios | `averageTicketRange` (enum), `hasDailyMenu`, `dailyMenuDescription` |
| Galardones | `awardBadges[]`, `michelinStars`, `fiftyBestRank` |
| Links | `instagramUrl`, `tripAdvisorUrl`, `theForkUrl`, `tiktokUrl` |
| Preferencias | `preferenceTags[]`, `dressCode` (enum) |

Cookie de contexto staff: `activeVenueId` (fallback `activeRestaurantId`).

## Roles staff

| Rol | Acceso |
|-----|--------|
| SUPER_ADMIN | Todos los venues |
| OWNER / MANAGER | Configuración + operaciones + marketplace |
| HOST | Operaciones del día |

## Cron recordatorios

```
GET /api/cron/reminders
Authorization: Bearer $CRON_SECRET
```

Envía recordatorios 24h y 2h antes si aún no se enviaron.

## Comunicaciones al cliente (emails transaccionales)

- Catálogo y textos por defecto: `src/domain/communications/catalog.ts` — Reserva confirmada, recibida, solicitud de grupo, validada, modificada, cancelada, recordatorio de reconfirmación, reconfirmada y no presentado.
- Plantillas por local: modelo `VenueEmailTemplate` (asunto, cuerpo, imagen, activo). `subject/body` nulos = texto por defecto. Render puro en `communications/render.ts` (se usa también para la vista previa en el panel). Variables `{{nombre}}`, `{{fecha}}`, `{{hora}}`, `{{personas}}`, `{{local}}`, `{{enlace_gestionar}}`, `{{enlace_cancelar}}`, `{{enlace_reconfirmar}}`…; `**negrita**` y `[Botón](url)`.
- Ajustes por local: `VenueCommunicationSettings` (validación manual → reservas online en `PENDING` + «recibida»; umbral de grupo → «solicitud de grupo»; reconfirmación y días antes).
- Panel: Ajustes → pestaña **Comunicaciones** (`/dashboard/settings?tab=communications`).
- Envíos: los dispara `domain/reservations/service.ts` (`createReservation` / `updateReservation`) vía `notificationsForUpdate`; `sendReservationNotification` evita duplicados de los tipos de un solo envío consultando `NotificationLog`. Sin `RESEND_API_KEY` se loguea en consola.
- Enlace público firmado (HMAC, `RESERVATION_LINK_SECRET` o `AUTH_SECRET`): `/r/<token>` para ver, reconfirmar o cancelar (respeta `cancellationHours`). La reconfirmación se guarda en `Reservation.reconfirmedAt` y se muestra en el panel.
- Imágenes: `POST /api/uploads` (staff) guarda en `UPLOADS_DIR`, `GET /api/uploads/<venueId>/<archivo>` las sirve.

```
GET /api/cron/reconfirmations
Authorization: Bearer $CRON_SECRET
```

Envía el recordatorio de reconfirmación N días antes (por local) a reservas `CONFIRMED` sin reconfirmar. Programar cada hora.

En **producción (Vercel)**, los crons de `vercel.json` invocan `/api/cron/reminders` y `/api/cron/campaigns` cada hora. Vercel envía `Authorization: Bearer $CRON_SECRET` si la variable está definida en el proyecto. En **local/Docker**, usa `curl` con el mismo header o deja `CRON_SECRET=docker-cron-secret` del compose.

## Deploy

| Entorno | Comando | Infra |
|---------|---------|-------|
| Demo local | `npm run up` | `docker-compose.yml` — Postgres 16 + app con migrate + seed |
| Local sin Docker | `npm run setup` + `npm run dev` | Postgres existente |
| Producción | `npm run deploy` | Vercel + `scripts/deploy-vercel.mjs` + crons en `vercel.json` |

## Fase 3 — Operaciones, CRM y marketing

### Mapa de mesas

- Editor: `/dashboard/floor-plan` — posición visual de mesas por zona (`posX`, `posY`, `width`, `height`)
- Host en vivo: pestaña **Mapa** en `/dashboard/host` con polling 15s
- API: `GET /api/venues/[slug]/floor-plan/live` (segmento dinámico unificado; el valor es el `venueId`)
- Dominio: `src/domain/floor-plan/floor-plan-service.ts` — `assignReservationTables`, `tableDisplayStatus`
- Requiere `capacityMode: "tables"` en el venue

### CRM

- Ficha comensal: `/dashboard/guests/[id]` — consentimiento marketing, notas, timeline
- Segmentos: `/dashboard/segments` — filtros JSON (`tags`, `minVisits`, `hasEmail`, `hasPhone`)
- Servicio: `src/domain/crm/segment-service.ts` — `resolveSegmentGuests`, `countSegmentGuests`

### Descuentos

- UI: `/dashboard/promos`
- Validación: `src/domain/marketing/promo-service.ts` — `validatePromo`, `calculateDiscountCents`
- Widget: campo `promoCode` en reserva + `GET /api/venues/[slug]/promo/validate`
- Redención atómica en `createReservation` (transacción Prisma)

### Campañas multicanal

- UI: `/dashboard/campaigns` — wizard con segmento, canales y plantilla `{{firstName}}`, `{{venueName}}`, `{{promoCode}}`
- Dominio: `src/domain/marketing/campaign-service.ts`
- Canales: `channels/email-channel.ts`, `sms-channel.ts`, `whatsapp-channel.ts`
- Solo destinatarios con opt-in (`marketingEmail`, `marketingSms`, `marketingWhatsapp`)
- Cron: `GET /api/cron/campaigns` — procesa campañas `SCHEDULED`

### Hub de integraciones

- UI: `/dashboard/integrations` — catálogo por categorías (redes, canales, TPV, marketplace, marketing, analítica)
- Catálogo estático: `src/domain/integrations/catalog.ts` (RESTOO + personal)
- Estados: `status-service.ts` — Conectada / Activa / Disponible / Próximamente según perfil venue, POS y env
- Métricas: `channel-stats-service.ts` — reservas y comensales por `Reservation.source` (mes actual, anterior, año)
- Modal de configuración para Square y Holded; resto informativo hasta integración real
- Fase 2: filtro/búsqueda por categoría, logos SVG, botones Perfil/Compartir, stats 0 en canales externos, deep-link `?tab=links` en Ajustes

### TPV (capa abstracta)

```
PosAdapter → SquareAdapter | HoldedAdapter
```

- Acciones: `src/app/actions/integrations.ts` — `connectPos`, `disconnectPos`, `testPosConnection`
- Hook: al marcar reserva `COMPLETED` → `pushIfCompleted` en `pos-service.ts`
- Webhook Square (log MVP): `POST /api/webhooks/square`
- Credenciales por venue en `PosIntegration.credentials` (JSON)

Variables: `TWILIO_*`, `SQUARE_*`, `HOLDED_API_KEY`

## Roadmap de producto (completado)

Además de las fases 1–3 anteriores, el roadmap operativo incluye:

- **Geo / mapa:** búsqueda por radio, bounds y distancia; `/explore?view=map`; `src/lib/google.ts`, `npm run db:geocode`
- **QR promos:** `src/lib/promo-qr.ts`, deep-link `/book/[slug]?promo=CODE`
- **Floor plan:** asignación mesa en host, CRUD zonas, `Zone.backgroundUrl`, `tableDisplayStatus` time-aware, `capacityMode`
- **Integraciones reales:** `IntegrationConnection`, import Google Places, webhook `POST /api/webhooks/integrations/[provider]`
- **Loyalty:** ledger `LoyaltyTransaction`, tiers, canje `Reward`, referidos, descuento tier en checkout
- **SEO:** JSON-LD `Restaurant` en `/venues/[slug]`, Street View con API key

Índice de skills y mapa de capas: [`SKILLS-AND-ARCHITECTURE.md`](SKILLS-AND-ARCHITECTURE.md).

## Roadmap Agente de IA (Fase 4+)

La capa conversacional y predictiva (voz, chat, CRM autónomo, yield IA, sala realtime) se documenta en [`AI-AGENT-ROADMAP.md`](AI-AGENT-ROADMAP.md). Reutiliza los servicios de dominio anteriores como herramientas deterministas del agente; no sustituye el motor de disponibilidad ni el flujo de reservas existente.

**Estado:** Fases 0–1 implementadas (runtime, 6 tools, `table-optimizer`, `reservation.create`). Fases 2–7 pendientes. Ver [`SKILLS-AND-ARCHITECTURE.md`](SKILLS-AND-ARCHITECTURE.md).
