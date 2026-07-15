# AI Agent Roadmap — Motor de Reservas

Este documento convierte la visión de **agente de IA orquestador invisible** (CoverManager + SevenRooms + OpenTable + TheFork) en un plan de implementación secuenciado sobre la plataforma existente. **No sustituye** el motor actual: lo envuelve con una capa conversacional y predictiva.

Para el diseño del sistema actual, ver [`ARCHITECTURE.md`](ARCHITECTURE.md).

---

## Principio rector

> La IA no reescribe la lógica de negocio. La IA **invoca herramientas deterministas** que delegan en los servicios de dominio ya probados.

El agente es el *front* (voz, chat, WhatsApp, Instagram) y el *cerebro* (razonamiento, CRM predictivo, yield). Las reservas, el anti-overbooking, los pagos y el CRM siguen pasando por Prisma + servicios en `src/domain/`.

---

## Estado actual (Fases 1–3 completadas)

| Capacidad | Ubicación | Reutilizable por el agente |
|-----------|-----------|----------------------------|
| Motor de disponibilidad + anti-overbooking | `src/domain/availability/engine.ts`, `fetch-context.ts` | Sí — tool `availability.check` |
| Crear/modificar reservas | `src/domain/reservations/service.ts` | Sí — tools `reservation.*` |
| Plano de mesas + asignación | `src/domain/floor-plan/floor-plan-service.ts` | Sí — tool `table.optimizeAssignment` |
| CRM + segmentos | `src/domain/crm/segment-service.ts` | Sí — tool `crm.lookup` |
| Campañas multicanal | `src/domain/marketing/campaign-service.ts` + `channels/` | Sí — extensión en Fase 4 |
| Promos / descuentos | `src/domain/marketing/promo-service.ts` | Sí — tool `yield.suggestDiscount` |
| Pagos Stripe (Checkout) | `src/domain/payments/stripe-service.ts` | Parcial — migrar a Payment Intents (Fase 7) |
| TPV abstracto | `src/domain/pos/adapter.ts`, `pos-service.ts` | Sí — enriquecimiento CRM (Fase 4) |
| Hub integraciones | `src/domain/integrations/catalog.ts`, `IntegrationConnection` | Sí — OAuth y canales |
| Widget embebible | `public/widget.js`, `/book/[slug]` | Sí — canal web del agente |
| Rate limiting | `src/lib/rate-limit.ts` | Sí — extender por canal/agente |

**Fase 0–1 implementadas:** runtime LLM, 6 tools deterministas, optimizador de mesas MVP, auditoría `AgentAction`, endpoint interno.

**No existe aún:** canales externos (WhatsApp/Instagram/voz), marketing autónomo, yield predictivo, SSE/WebSocket en sala, ni pgvector.

---

## Stack recomendado

| Capa | Elección | Motivo |
|------|----------|--------|
| Orquestación | **Vercel AI SDK** + **AI Gateway** | Encaja con Next.js 16 + deploy Vercel; tool calling nativo, streaming, routing/failover entre modelos |
| Modelo de razonamiento | **Gemini Flash** (primario) + **GPT-4o mini** (fallback vía Gateway) | Latencia y coste bajos; Flash cumple el objetivo <200 ms en validaciones vía tools |
| Voz | **Twilio** (telefonía, ya usado para SMS/WhatsApp) + **OpenAI Realtime API** o **Gemini Live** | Barge-in, interrupciones, codec Opus vía WebRTC; reutiliza `TWILIO_*` existentes |
| Texto omnicanal | Twilio WhatsApp/SMS + **Meta Graph API** (Instagram DM) + chat web in-app | Canales ya modelados en `ReservationSource` (`PHONE`, `WHATSAPP`, `INSTAGRAM`) |
| Memoria / SCV | **pgvector** en Postgres existente | Sin nuevo datastore; embeddings de perfil, preferencias, tickets TPV |
| Pagos agente | **Stripe Payment Intents** (no Checkout desde el agente) | PCI: la IA nunca toca PAN; solo crea intents y consume webhooks |
| Tiempo real sala | **SSE** (MVP) → WebSocket; render **Canvas 2D** (MVP) → WebGPU (Fase 6 avanzada) | Sustituye polling 15s en `/dashboard/host` |

### Variables de entorno nuevas (por fase)

```bash
# Fase 0+
AI_GATEWAY_URL=                    # o AI SDK provider keys
GOOGLE_GENERATIVE_AI_API_KEY=      # Gemini Flash
OPENAI_API_KEY=                    # fallback + Realtime (Fase 3)

# Fase 2+
META_APP_ID=
META_APP_SECRET=
META_WEBHOOK_VERIFY_TOKEN=

# Fase 3+
TWILIO_VOICE_WEBHOOK_URL=          # ya parcialmente cubierto por TWILIO_*

# Fase 4+
# pgvector: extensión en Postgres, sin env extra

# Fase 7
STRIPE_WEBHOOK_SECRET=             # ya existe; ampliar eventos payment_intent.*
AGENT_OAUTH_CLIENT_ID=
AGENT_OAUTH_CLIENT_SECRET=
```

---

## Arquitectura objetivo

```mermaid
flowchart TD
  voice["Voice / Telephony (Twilio + Realtime model)"] --> runtime
  wa["WhatsApp / Instagram / Web chat"] --> runtime
  widget["Web widget / iFrame"] --> runtime
  runtime["Agent Runtime (AI SDK + Gateway)"] --> tools
  subgraph tools [Deterministic Tool Layer]
    avail["availability.check"]
    book["reservation.create / modify / cancel"]
    table["table.optimizeAssignment"]
    crm["crm.lookup / enrich"]
    promo["yield.suggestDiscount"]
    pay["payments.createIntent"]
  end
  tools --> domain["Existing domain services + Prisma"]
  domain --> db[("Postgres + pgvector")]
  domain --> realtime["SSE/WebSocket -> floor plan"]
```

### Capas propuestas (nuevos directorios)

```
src/domain/agent/
  runtime.ts           # loop del agente, system prompt, guardrails
  tools/               # wrappers tipados sobre domain services
  prompts/             # objetivos de negocio por venue
  audit.ts             # registro AgentAction

src/app/api/agent/
  chat/route.ts        # web chat (Fase 2)
  voice/route.ts       # Twilio media bridge (Fase 3)
  webhooks/
    whatsapp/route.ts
    instagram/route.ts

prisma/schema.prisma   # AgentConversation, AgentMessage, AgentAction, ChannelIdentity, ...
```

---

## Trazabilidad competidores → fases

| Inspiración | Capacidad clave | Fase |
|-------------|-----------------|------|
| **CoverManager** | No-commission, widget white-label, cross-selling grupo, prepagos/no-show | Fase 0–2 (widget), Fase 5 (yield), Fase 7 (pagos) |
| **SevenRooms** | CRM hiper-personalizado, SCV, marketing post-visita | Fase 4 |
| **OpenTable** | Optimización de mesas, efecto red, integraciones maduras | Fase 1 (optimizer), Fase 6–7 (Wallet, OAuth) |
| **TheFork** | Yield management, demanda en horas valle, fidelización | Fase 5, marketplace existente |

---

## Fase 0 — Fundamentos de IA

**Objetivo:** Infraestructura mínima del agente sin canales externos: runtime, registro de herramientas, auditoría y evaluación.

### Integración con código existente

- Envolver `getAvailabilityBySlug`, `createReservation` de `src/domain/reservations/service.ts`.
- Reutilizar `validateSlotAvailable` de `src/domain/availability/engine.ts` dentro de tools (nunca saltarse la transacción Prisma).
- Extender rate limit en `src/lib/rate-limit.ts` con claves `agent:{venueId}:{channel}`.

### Nuevos modelos Prisma

```prisma
model AgentConversation {
  id          String   @id @default(cuid())
  venueId     String
  channel     String   // web | whatsapp | instagram | phone
  externalId  String?  // Twilio SID, Meta thread id, etc.
  guestId     String?
  status      String   @default("active")
  metadata    Json?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  messages    AgentMessage[]
  actions     AgentAction[]
}

model AgentMessage {
  id             String   @id @default(cuid())
  conversationId String
  role           String   // user | assistant | tool
  content        String
  toolCalls      Json?
  latencyMs      Int?
  createdAt      DateTime @default(now())
}

model AgentAction {
  id             String   @id @default(cuid())
  conversationId String
  toolName       String
  input          Json
  output         Json?
  success        Boolean
  error          String?
  createdAt      DateTime @default(now())
}

model ChannelIdentity {
  id         String   @id @default(cuid())
  venueId    String
  channel    String
  externalId String   // phone hash, ig user id
  guestId    String?
  @@unique([venueId, channel, externalId])
}
```

### Nuevos archivos

- `src/domain/agent/runtime.ts` — AI SDK `generateText` / `streamText` con tool registry.
- `src/domain/agent/tools/index.ts` — registro central de tools.
- `src/domain/agent/prompts/system.ts` — prompt base (español, tono venue, GDPR).
- `src/domain/agent/audit.ts` — persistir `AgentAction` en cada tool call.
- `src/app/api/agent/internal/route.ts` — endpoint protegido (staff/super-admin) para pruebas.
- `src/domain/agent/eval/` — casos golden: "reserva 4 personas jueves 21:00", "slot no disponible → alternativas".

### Riesgos

- LLM inventa disponibilidad → **mitigación:** toda confirmación pasa por `validateSlotAvailable` en transacción.
- Coste de tokens sin control → Gateway + límites por conversación/venue.
- Alucinaciones en alergias/notas → tool `reservation.create` valida con Zod (`src/lib/validations`).

### Criterios de aceptación

- [x] Endpoint interno responde a "¿hay mesa para 2 el viernes?" invocando `availability.check` con datos reales del seed (`POST /api/agent/internal`).
- [x] Cada tool call queda en `AgentAction` (`src/domain/agent/audit.ts`).
- [x] Tests unitarios de tools sin llamar al LLM (`src/domain/agent/tools/availability.test.ts`).
- [x] Fallback de modelo vía AI Gateway documentado en `.env.example`.

### Competidor

CoverManager (API robusta) — esta fase establece la **API-First** que luego alimentará centralita VoIP.

---

## Fase 1 — Reasoning Core + herramientas deterministas

**Objetivo:** El agente no solo rellena huecos; **maximiza ticket medio y capacidad futura** al asignar mesas y proponer slots.

### Integración

- `calculateSlots` / `validateSlotAvailable` — `src/domain/availability/engine.ts`
- `createReservation`, `updateReservationStatus` — `src/domain/reservations/service.ts`
- `assignReservationTables`, `getLiveFloorPlan` — `src/domain/floor-plan/floor-plan-service.ts`

### System prompt (objetivo de negocio)

Prioridades codificadas en `src/domain/agent/prompts/business-objectives.ts`:

1. Maximizar **ticket medio por mesa ocupada** (dejar mesas ampliables libres para grupos probables).
2. Minimizar **no-shows** (sugerir depósito si `guest.noShowCount > 0`).
3. Respetar **preferencias CRM** (`Guest.allergies`, `tags`, notas en `GuestNote`).
4. Nunca confirmar sin tool `reservation.create` exitoso.

### Nuevo: optimizador de mesas

`src/domain/agent/table-optimizer.ts`

Entrada: `partySize`, slots candidatos, mesas libres del turno (desde `getLiveFloorPlan`).

Heurística MVP (antes de ML):

- Para `partySize=2`, preferir mesa `maxCapacity=2` sobre mesa `maxCapacity=4` ampliable.
- Penalizar unir mesas adyacentes si el histórico de walk-ins del turno (últimas 8 semanas) supera umbral.
- Output: `{ tableIds, score, rationale }` para que el LLM explique al comensal.

### Tools nuevas

| Tool | Delega en |
|------|-----------|
| `availability.check` | `getAvailabilityBySlug` |
| `availability.suggestAlternatives` | `calculateSlots` ±30 min |
| `reservation.create` | `createReservation` + `assignReservationTables` |
| `reservation.modify` | servicio existente + re-validación slot |
| `reservation.cancel` | `updateReservationStatus` → CANCELLED |
| `table.optimizeAssignment` | `table-optimizer.ts` |

### Riesgos

- Optimizer demasiado agresivo → flag `venue.agentTableOptimizationEnabled` (default off en MVP).
- Condiciones de carrera en asignación → misma transacción que `createReservation`.

### Criterios de aceptación

- [x] Reserva de 2 personas no ocupa mesa de 4 si hay mesa de 2 libre (test unitario optimizer).
- [x] Tool `reservation.create` devuelve `confirmationCode` y dispara email vía `sendReservationNotification`.
- [ ] Latencia tool `availability.check` < 200 ms p95 en seed local (sin LLM) — verificar en entorno con DB.
- [x] Documentación del prompt en español con ejemplos de interrupción ("mejor para 4").

### Competidor

OpenTable (combinación automática de mesas) + CoverManager (políticas no-show configurables vía `Venue.cancellationHours`, `depositRequired`).

---

## Fase 2 — Canales conversacionales de texto

**Objetivo:** Un solo runtime atiende WhatsApp, Instagram DM y chat web con el mismo contexto y tools de Fase 1.

### Integración

- Webhooks Twilio existentes pattern: `src/app/api/webhooks/stripe/route.ts` (validación firma).
- Canales WhatsApp: `src/domain/marketing/channels/whatsapp-channel.ts` (envío; invertir para inbound).
- `ReservationSource`: `INSTAGRAM`, `PHONE` ya en schema; añadir uso consistente al crear reserva.
- Catálogo integraciones: categoría `phone_assistants` en `src/domain/integrations/catalog.ts`.

### Nuevos endpoints

- `POST /api/agent/webhooks/whatsapp` — Twilio inbound, vincula `ChannelIdentity` → `Guest`.
- `POST /api/agent/webhooks/instagram` — Meta webhook.
- `POST /api/agent/chat` — widget / dashboard test; SSE streaming opcional.

### Flujo WhatsApp (ejemplo)

```
Comensal → Twilio → webhook → resolve ChannelIdentity
         → AgentRuntime (historial AgentMessage)
         → tools availability / reservation
         → respuesta Twilio + persistencia
```

### Gestión de interrupciones

- Mantener `pendingIntent` en `AgentConversation.metadata` (JSON): `{ partySize, date, time }`.
- Al detectar corrección en NLU ("mejor 4 personas"), actualizar metadata antes del siguiente tool call.

### Riesgos

- Ventana 24h WhatsApp → plantillas aprobadas para confirmaciones fuera de ventana.
- Meta app review → sandbox primero; webhook verify token.
- PII en logs → redactar teléfono/email en `AgentMessage` para roles no OWNER.

### Criterios de aceptación

- [ ] Reserva completa vía WhatsApp sandbox Twilio contra venue demo (requiere credenciales Twilio + DB).
- [x] Mismo `conversationId` retoma contexto tras mensaje tardío (<24h) — `resolveOrCreateChannelConversation` por `externalId`.
- [x] Chat web en `/book/[slug]` opción "Hablar con asistente" (`venue.agentChatEnabled`, `POST /api/agent/chat`).
- [x] `source` correcto en `Reservation` por canal (`channelToReservationSource` en tools).

### Implementado (Fase 2)

- `Venue.agentChatEnabled` + migración `20250614000000_agent_phase2`
- `src/domain/agent/channel-service.ts`, `pending-intent.ts`, `inbound.ts`
- `POST /api/agent/webhooks/whatsapp` (Twilio TwiML + firma)
- `POST /api/agent/webhooks/instagram` (Meta verify + firma)
- `POST /api/agent/chat` + `AgentChatPanel` en widget de reserva
- Toggle en dashboard Ajustes · Operación
- Tests: `pending-intent.test.ts`, `channel-service.test.ts`, `twilio-webhook.test.ts`

### Competidor

CoverManager (omnipresencia widget + canales) + TheFork (captación, pero redirigiendo a canal directo sin comisión extra).

---

## Fase 3 — Voz AI (telefonía)

**Objetivo:** Reservas por llamada con latencia percibida <150 ms en turn-taking, barge-in y validación de disponibilidad vía tools.

### Integración

- Twilio Voice TwiML → Media Streams → WebSocket a `src/app/api/agent/voice/route.ts`.
- Realtime model (OpenAI Realtime o Gemini Live) con function calling mapeado a las mismas tools de Fase 1.
- Transcripción almacenada en `AgentMessage` (consentimiento: aviso al inicio de llamada).

### Arquitectura voz

```mermaid
sequenceDiagram
  participant Caller
  participant Twilio
  participant VoiceRoute as api/agent/voice
  participant Realtime as Realtime LLM
  participant Tools as domain tools
  Caller->>Twilio: llamada entrante
  Twilio->>VoiceRoute: Media Stream WebSocket
  VoiceRoute->>Realtime: audio Opus
  Realtime->>Tools: availability.check
  Tools-->>Realtime: slots JSON
  Realtime-->>VoiceRoute: audio respuesta
  VoiceRoute-->>Twilio: audio
  Twilio-->>Caller: voz sintética
```

### Riesgos

- Coste Realtime API alto → límite duración llamada, fallback a DTMF + SMS link.
- Grabación legal (GDPR/LOPD) → configuración por `Venue` + pista legal al inicio.
- Ruido en restaurante (walk-in phone) → VAD agresivo + confirmación verbal de fecha/hora.

### Criterios de aceptación

- [ ] Llamada demo crea reserva `source: PHONE` con código de confirmación.
- [ ] Interrupción "espera, mejor 4 personas" re-ejecuta tools sin colgar.
- [ ] `availability.check` en hot path < 200 ms (medido en `AgentAction`).
- [ ] Integración listada como "Activa" en hub cuando `TWILIO_*` + voice webhook configurados.

### Competidor

CoverManager (AssistantBot / centralitas VoIP).

---

## Fase 4 — CRM inteligente + marketing predictivo autónomo

**Objetivo:** Single Customer View enriquecido con TPV y comportamiento; campañas **propuestas** por IA con aprobación humana (human-in-the-loop).

### Integración

- `Guest`, `GuestNote`, `GuestSegment` — schema existente.
- `resolveSegmentGuests`, `countSegmentGuests` — `src/domain/crm/segment-service.ts`.
- `sendCampaign`, cron `/api/cron/campaigns` — `src/domain/marketing/campaign-service.ts`.
- `pushIfCompleted` + tickets Square/Holded — `src/domain/pos/pos-service.ts`, adapters en `src/domain/pos/`.

### Nuevos componentes

- Extensión Postgres: `CREATE EXTENSION vector;`
- `GuestProfileEmbedding` (pgvector) — resumen NLP de tickets, preferencias vino, zona terraza.
- `src/domain/agent/crm-enrichment.ts` — post `COMPLETED`: parse ticket JSON → tags + `lifetimeSpendCents`.
- `src/domain/agent/marketing-agent.ts` — detecta triggers RFM:
  - Alto gasto vino + ausencia > 30 días → draft campaña WhatsApp personalizada.
- UI: `/dashboard/campaigns` botón "Sugerencias IA" → revisar/editar → aprobar envío.

### Ejemplo de trigger (especificación Parte 2)

> Cliente X gasta >150€ en vino, viene jueves cada ~3 semanas, no ha venido este mes  
> → Agente genera mensaje + mesa en zona preferida + sugerencia botella nueva  
> → Manager aprueba → `sendCampaign` existente

### Riesgos

- Marketing no solicitado → respetar `marketingEmail/Sms/Whatsapp`; solo opt-in.
- NLP incorrecto en ticket → confianza score; no auto-tag bajo umbral.
- GDPR — derecho al olvido debe borrar embeddings.

### Criterios de aceptación

- [ ] Tras reserva COMPLETED con Square conectado, `Guest.tags` puede incluir categorías inferidas (test con payload mock).
- [ ] Dashboard muestra ≥1 sugerencia de campaña/semana en seed enriquecido.
- [ ] Ningún envío autónomo sin status `APPROVED` en metadata de campaña.
- [ ] búsqueda semántica "clientes amantes del vino" devuelve guest relevante (pgvector).

### Competidor

SevenRooms (data stitching POS + WiFi + reservas; WiFi fuera de alcance MVP).

---

## Fase 5 — Yield management con IA

**Objetivo:** Descuentos dinámicos **solo** cuando la ocupación predictiva del turno < 40%, protegiendo margen (modelo TheFork controlado por el restaurante).

### Integración

- `validatePromo`, `calculateDiscountCents` — `src/domain/marketing/promo-service.ts`.
- `calculateSlots` + histórico reservas — estimar ocupación por slot.
- Marketplace `/explore` — badge "Oferta IA" cuando promo yield activa.
- `Venue.marketplaceCommissionBps` — sin comisión extra por yield (alineado CoverManager no-commission en widget).

### Nuevo modelo

```prisma
model OccupancyForecast {
  id              String   @id @default(cuid())
  venueId         String
  serviceId       String
  slotStart       DateTime
  predictedPct    Float    // 0-100
  actualPct       Float?
  modelVersion    String
  createdAt       DateTime @default(now())
  @@index([venueId, slotStart])
}
```

### Tool `yield.suggestDiscount`

- Input: `venueId`, `dateTime`, `partySize`.
- Si `predictedPct < 40` → crear/activar `PromoCode` temporal o sugerir existente.
- Guardrails: `maxDiscountPercent`, blackout fechas, no apilar con promo manual.

### Riesgos

- Canibalización de reservas full-price → solo slots bajo umbral; límite de usos/día.
- Predicción mala en locales nuevos → fallback reglas (día semana + media 4 semanas).

### Criterios de aceptación

- [ ] Slot con histórico bajo muestra promo en widget cuando flag activo.
- [ ] Slot >40% ocupación predictiva no genera descuento (test unitario).
- [ ] Informe en dashboard: uplift reservas vs descuento concedido.

### Competidor

TheFork (Yums, promos agresivas) — aquí el restaurante **controla** cuándo cede margen.

---

## Fase 6 — Multimedia y sala en tiempo real

**Objetivo:** Plano de sala sub-segundo entre dispositivos; experiencias audiovisuales en flujo de reserva; notificaciones enriquecidas.

### Integración

- Sustituir polling 15s en `src/components/dashboard/host-floor-map.tsx` por **SSE**:
  - `GET /api/venues/[slug]/floor-plan/stream`
- Editor existente: `src/components/dashboard/floor-plan-editor.tsx`.
- Galería venue: `Venue.galleryUrls`, `coverImageUrl` — streaming vídeo experiencia "Barra del Chef".

### Entregables técnicos

| Componente | MVP | Avanzado |
|------------|-----|----------|
| Floor plan live | SSE + Canvas 2D | WebGPU (`@webgpu/types`, fallback Canvas) |
| Vídeo experiencia | `<video>` H.264/VP9 en booking widget | AV1 con transcode en upload (CDN) |
| Notificaciones | Email existente + SMS | Apple Wallet / Google Pass (JWT pass files) |

### Tool agente sala (host_assistants)

- `table.suggestReconfiguration` — "Si unes mesa 4 y 5, +2 comensales a las 21:30" usando optimizer + forecast walk-ins.

### Riesgos

- WebGPU soporte iPad antiguos → feature detect + Canvas fallback.
- AV1 encode costoso → async job en upload, servir H.264 mientras tanto.
- SSE en Vercel → límites de duración; considerar Redis pub/sub o Pusher en producción.

### Criterios de aceptación

- [ ] Dos browsers en `/dashboard/host` ven cambio de mesa < 2s tras asignación.
- [ ] Reserva "Experiencia Barra" muestra vídeo loop en `/book/[slug]`.
- [ ] Pass Wallet descargable tras confirmación (feature flag).

### Competidor

SevenRooms (floor plan tiempo real) + OpenTable (notificaciones enriquecidas).

---

## Fase 7 — Seguridad, cumplimiento y pagos agente

**Objetivo:** PCI-DSS vía Payment Intents; OAuth2 scoped para acciones del agente; auditoría completa; postura GDPR "datos del restaurante".

### Integración

- Migrar flujos depósito/no-show desde Stripe Checkout → **Payment Intents** en `src/domain/payments/stripe-service.ts`.
- Webhook `src/app/api/webhooks/stripe/route.ts` — manejar `payment_intent.succeeded`.
- Rate limit + middleware auth — `src/middleware.ts`, `src/lib/rate-limit.ts`.
- `IntegrationConnection` — tokens OAuth por proveedor externo.

### OAuth2 para agente

- Scope por acción: `reservation:create`, `payment:intent`, `campaign:send`.
- Tokens one-time o JWT corta vida (5 min) emitidos tras login staff o webhook firmado Twilio/Meta.
- El LLM **nunca** recibe secretos Stripe; solo IDs de intent devueltos por tool.

### Postura GDPR / Zero-Knowledge (negocio)

- Datos alojados en Postgres del tenant (Organization → Venue).
- Export/borrado guest incluye `AgentConversation`, embeddings, `AgentAction`.
- DPA con proveedores IA: opt-out de training donde el provider lo permita (Gateway config).

### Riesgos

- Regresión pagos marketplace al migrar Checkout → migración gradual por `source`.
- OAuth mal scopeado → tests de penetración en tools; deny-by-default.

### Criterios de aceptación

- [ ] Agente crea Payment Intent depósito; webhook confirma reserva sin PAN en logs.
- [ ] Token sin scope `campaign:send` no puede invocar tool de envío.
- [ ] Export JSON de guest incluye historial agente (RGPD Art. 20).
- [ ] Documentación PCI: SAQ A (agente no toca cardholder data).

### Competidor

OpenTable (infra segura, integraciones maduras) + CoverManager (políticas cancelación/no-show ya en `Venue`).

---

## Secuencia recomendada y dependencias

```mermaid
flowchart LR
  P0[Fase 0 Fundamentos] --> P1[Fase 1 Reasoning Core]
  P1 --> P2[Fase 2 Texto]
  P1 --> P3[Fase 3 Voz]
  P1 --> P5[Fase 5 Yield]
  P2 --> P4[Fase 4 CRM predictivo]
  P3 --> P4
  P1 --> P6[Fase 6 Sala realtime]
  P4 --> P7[Fase 7 Seguridad]
  P5 --> P7
  P6 --> P7
```

| Fase | Duración estimada | Dependencias |
|------|-------------------|--------------|
| 0 | 1–2 semanas | — |
| 1 | 2–3 semanas | 0 |
| 2 | 2–3 semanas | 1 |
| 3 | 3–4 semanas | 1 |
| 4 | 3–4 semanas | 1, 2 o 3 |
| 5 | 2 semanas | 1 |
| 6 | 3–4 semanas | 1 |
| 7 | 2–3 semanas | 4, 5, 6 (parcial) |

---

## Cross-selling de grupo (CoverManager) — nota de diseño

El schema ya tiene `Organization` → múltiples `Venue`. Fase 2+ puede añadir tool:

- `availability.checkGroup` — si venue A lleno, sugiera venue B mismo `organizationId` con slot cercano.
- UI widget: "Alternativa disponible en [Hermano]" con un clic.

Implementación tras Fase 1 (misma API de disponibilidad, sin nuevo motor).

---

## Métricas de éxito (KPIs)

| KPI | Objetivo |
|-----|----------|
| Latencia `availability.check` (p95) | < 200 ms |
| Conversión chat/voz → reserva confirmada | > 35% |
| Tiempo medio reserva por voz | < 3 min |
| Uplift ticket medio (optimizer mesas) | +5–10% |
| No-show rate con depósito IA-sugerido | −20% relativo |
| Ocupación horas valle con yield IA | +15% |
| Coste IA / reserva confirmada | < 0,15 € |

---

## Próximo paso

Aprobar **Fase 0** como primer ticket de implementación: dependencias npm (`ai`, `@ai-sdk/google`, `@ai-sdk/openai`), modelos Prisma agente, tool registry sobre servicios existentes, endpoint interno de prueba y suite eval.

No iniciar Fase 3 (voz) antes de Fase 1 estable — la voz amplifica errores del reasoning core.

---

## Referencias internas

- Arquitectura actual: [`ARCHITECTURE.md`](ARCHITECTURE.md)
- Schema: [`prisma/schema.prisma`](../prisma/schema.prisma)
- Motor disponibilidad: [`src/domain/availability/engine.ts`](../src/domain/availability/engine.ts)
- Reservas: [`src/domain/reservations/service.ts`](../src/domain/reservations/service.ts)
- Plano mesas: [`src/domain/floor-plan/floor-plan-service.ts`](../src/domain/floor-plan/floor-plan-service.ts)
- CRM: [`src/domain/crm/segment-service.ts`](../src/domain/crm/segment-service.ts)
- Campañas: [`src/domain/marketing/campaign-service.ts`](../src/domain/marketing/campaign-service.ts)
- Integraciones: [`src/domain/integrations/catalog.ts`](../src/domain/integrations/catalog.ts)
