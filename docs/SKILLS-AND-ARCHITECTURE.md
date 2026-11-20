# Skills y arquitectura — Motor de Reservas

Guía de referencia: **qué arquitectura usa el proyecto**, **qué skills instalar** según la fase de trabajo, y **cómo se relacionan** con la documentación existente.

| Documento | Contenido |
|-----------|-----------|
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | Diseño técnico actual (motor, marketplace, operaciones) |
| [`AI-AGENT-ROADMAP.md`](AI-AGENT-ROADMAP.md) | Roadmap agente IA (Fases 0–7) |
| Este archivo | Mapa de arquitectura + skills recomendados por dominio |

---

## 1. Arquitectura del proyecto (orden de capas)

```mermaid
flowchart TB
  subgraph channels [Canales - presente y futuro]
    widget[Widget /book]
    explore[Marketplace /explore]
    account[Cuenta /account]
    dashboard[Dashboard staff]
    agentFuture[Agente IA - Fase 0+]
  end

  subgraph app [src/app]
    pages[Pages App Router]
    api[API Route Handlers]
    actions[Server Actions]
  end

  subgraph domain [src/domain - nucleo de negocio]
    avail[availability/]
    res[reservations/]
    mkt[marketplace/]
    mktg[marketing/]
    crm[crm/]
    floor[floor-plan/]
    pay[payments/]
    pos[pos/]
    int[integrations/]
    agentLayer[agent/ - Fase 0]
  end

  subgraph infra [src/lib + prisma]
    prisma[Prisma + Postgres]
    auth[NextAuth]
    google[google.ts]
    rate[rate-limit.ts]
  end

  channels --> app
  app --> domain
  domain --> infra
  agentFuture --> agentLayer
  agentLayer --> domain
```

### Regla de oro (agente IA)

> La IA **no reescribe** el dominio. Invoca **tools deterministas** que delegan en `src/domain/*` y Prisma con transacciones (anti-overbooking).

---

## 2. Estado por fase de producto

| Fase | Ámbito | Estado | Rutas / módulos clave |
|------|--------|--------|------------------------|
| **1** | Widget B2B + auth multi-tenant | Hecho | `/book/[slug]`, `availability/engine.ts` |
| **2** | Marketplace B2C + Stripe + loyalty | Hecho | `/explore`, `/venues/[slug]`, `loyalty-service.ts` |
| **3** | Operaciones, CRM, campañas, integraciones | Hecho | `/dashboard/*`, `floor-plan/`, `integrations/` |
| **3+** | Geo, mapa, QR promos, Google Places, webhooks | Hecho | `explore-map.tsx`, `promo-qr.ts`, `connection-service.ts` |
| **0** | Agente IA — fundamentos (runtime, tools, audit) | **Hecho** | `src/domain/agent/`, `POST /api/agent/internal` |
| **1** | Agente IA — reasoning core (optimizer, reservas) | **Hecho** | `table-optimizer.ts`, 6 tools, `business-objectives.ts` |
| **2** | Agente IA — canales texto (WhatsApp, IG, chat web) | **Hecho** | `inbound.ts`, webhooks, `POST /api/agent/chat`, `AgentChatPanel` |
| **3+** | Agente IA — voz, CRM predictivo | **Pendiente** | Ver [`AI-AGENT-ROADMAP.md`](AI-AGENT-ROADMAP.md) Fases 3–7 |

### Capas de dominio implementadas (reutilizables por el agente)

| Módulo | Path | Tool agente (futuro) |
|--------|------|----------------------|
| Disponibilidad | `src/domain/availability/` | `availability.check` |
| Reservas | `src/domain/reservations/service.ts` | `reservation.*` |
| Plano mesas | `src/domain/floor-plan/` | `table.optimizeAssignment` |
| CRM | `src/domain/crm/segment-service.ts` | `crm.lookup` |
| Promos | `src/domain/marketing/promo-service.ts` | `yield.suggestDiscount` |
| Campañas | `src/domain/marketing/campaign-service.ts` | extensión Fase 4 |
| Pagos | `src/domain/payments/stripe-service.ts` | `payments.createIntent` (Fase 7) |
| Integraciones | `src/domain/integrations/` | OAuth + canales |
| Marketplace | `src/domain/marketplace/search-service.ts` | búsqueda geo |

### Arquitectura agente (Fases 0–2 implementadas)

```
src/domain/agent/
  runtime.ts
  inbound.ts           # orquestación canal → runtime
  channel-service.ts   # ChannelIdentity, conversación por externalId
  pending-intent.ts    # metadata partySize/date/time
  table-optimizer.ts
  tools/               # availability, reservation, table optimize
  prompts/             # system + business-objectives
  audit.ts
  eval/cases.ts
src/app/api/agent/
  internal/route.ts
  chat/route.ts
  webhooks/whatsapp/route.ts
  webhooks/instagram/route.ts
src/components/booking/agent-chat-panel.tsx
prisma/schema.prisma   # AgentConversation, AgentMessage, AgentAction, ChannelIdentity, Venue.agentChatEnabled
```

Pendiente Fase 3+: voz, CRM predictivo. Ver [`AI-AGENT-ROADMAP.md`](AI-AGENT-ROADMAP.md).

---

## 3. Skills recomendados por dominio

Búsqueda vía [skills.sh](https://skills.sh/) y CLI `npx skills find <query>`. Priorizar fuentes oficiales con alto número de instalaciones.

### 3.1 Núcleo Next.js / React (siempre activos)

| Skill | Fuente | Installs / reputación | Cuándo usarlo |
|-------|--------|----------------------|---------------|
| `next-best-practices` | `vercel-labs/next-skills` | Repo oficial Next.js | App Router, routing, data fetching, convenciones Next 16 |
| `react-best-practices` | `vercel-labs/agent-skills` | ~185K+ (leaderboard) | Rendimiento React, Server Components, bundles |
| `next-cache-components` | `vercel-labs/next-skills` | Oficial Vercel | PPR, `use cache`, migración de caché |

```bash
npx skills add vercel-labs/next-skills --skill next-best-practices -a cursor -y
npx skills add vercel-labs/agent-skills --skill react-best-practices -g -a cursor -y
npx skills add vercel-labs/next-skills --skill next-cache-components -a cursor -y
```

### 3.2 Infra Vercel / deploy

| Skill | Cuándo usarlo |
|-------|---------------|
| `vercel-cli` | Env vars, `vercel deploy`, logs |
| `deployments-cicd` | Crons (`vercel.json`), previews, promote |
| `vercel-functions` | API routes, webhooks, cron handlers |
| `env-vars` | `AUTH_SECRET`, `DATABASE_URL`, claves Stripe/Google |

```bash
npx skills find deploy vercel
npx skills add vercel-labs/agent-skills --skill vercel-deploy-claimable -a cursor -y  # previews rápidos
```

### 3.3 Datos — Prisma / Postgres

| Skill | Cuándo usarlo |
|-------|---------------|
| Skills Prisma (plugin Cursor) | `migrate dev`, `db seed`, schema, client v7 |
| `supabase-postgres-best-practices` | Optimización queries si usas Neon/Supabase |

Ya disponibles en el workspace vía plugin Prisma (`prisma-cli-*`, `prisma-client-api-*`).

### 3.4 Pagos y marketplace

| Skill | Cuándo usarlo |
|-------|---------------|
| Documentación Stripe en código | `stripe-service.ts`, webhooks `/api/webhooks/stripe` |
| `shadcn` (Vercel plugin) | UI dashboard, forms, componentes |

### 3.5 Integraciones y mensajería

| Skill | Cuándo usarlo |
|-------|---------------|
| Twilio Developer Kit (plugin Cursor) | SMS/WhatsApp campañas; **Fase 3 voz** (`twilio-voice-*`, `twilio-messaging-*`) |
| `twilio-webhook-architecture` | Patrón firma HMAC (igual que `INTEGRATION_WEBHOOK_SECRET`) |

```bash
npx skills find twilio webhook
npx skills find stripe payments
```

### 3.6 Agente IA (Fase 0+ — próximo bloque de trabajo)

| Skill | Cuándo usarlo |
|-------|---------------|
| `ai-sdk` | Vercel AI SDK, tool calling, streaming |
| `ai-gateway` | Routing Gemini ↔ OpenAI, failover, coste |
| `ai-architect` (Cloudflare plugin) | Diseño agente si se evalúa Workers (alternativa) |

```bash
npx skills find ai sdk vercel
npx skills add vercel-labs/agent-skills --skill ai-sdk -a cursor -y   # si existe en repo
```

Variables nuevas: ver sección env en [`AI-AGENT-ROADMAP.md`](AI-AGENT-ROADMAP.md).

### 3.7 Calidad de código

| Skill | Cuándo usarlo |
|-------|---------------|
| `review-bugbot` | Antes de PR / tras features grandes |
| `review-security` | Webhooks, auth, integraciones |
| `react-best-practices` | Tras editar varios TSX del dashboard |

### 3.8 UI / marketplace

| Skill | Cuándo usarlo |
|-------|---------------|
| `frontend-design` | `/explore`, fichas venue, landing |
| `shadcn` | Componentes dashboard consistentes |

```bash
npx skills add vercel-labs/agent-skills --skill frontend-design -g -a cursor -y
```

---

## 4. Matriz: tarea del proyecto → skill → arquitectura

| Si trabajas en… | Skill primario | Capa de código |
|-----------------|----------------|----------------|
| Motor de slots / overbooking | Tests + dominio (sin skill LLM) | `domain/availability/` |
| Mapa `/explore` | `next-best-practices`, `frontend-design` | `components/marketplace/`, `lib/google.ts` |
| Promos / QR | `next-best-practices` | `lib/promo-qr.ts`, `actions/marketing.ts` |
| Floor plan / host | `react-best-practices` | `domain/floor-plan/`, `dashboard/host` |
| Integraciones OAuth/webhook | `twilio-webhook-architecture`, security-review | `domain/integrations/`, `api/webhooks/` |
| Loyalty / referidos | Prisma skills | `domain/marketplace/loyalty-*` |
| Deploy Vercel | `vercel-cli`, `deployments-cicd` | `scripts/deploy-vercel.mjs`, `vercel.json` |
| **Agente Fase 0** | `ai-sdk`, `ai-gateway` | `domain/agent/` (nuevo) |
| **Agente Fase 3 voz** | `twilio-voice-conversation-relay` | `api/agent/voice/` (nuevo) |
| Documentación | Este doc + `ARCHITECTURE.md` | `docs/` |

---

## 5. Skills ya disponibles en Cursor (plugins)

No requieren `npx skills add` — ya cargados en el IDE:

| Plugin | Skills útiles para este repo |
|--------|------------------------------|
| **Vercel** | `nextjs`, `ai-sdk`, `ai-gateway`, `vercel-functions`, `routing-middleware`, `bootstrap` |
| **Prisma** | CLI migrate/seed, client API, schema v7 |
| **Twilio** | messaging, voice, webhooks, compliance |
| **Sentry** | `sentry-sdk-setup` (si se añade observabilidad) |
| **Cursor** | `review-bugbot`, `review-security`, `frontend-design`, `create-rule` |

Usar **`/skill-name`** o mencionar el dominio en el prompt para activarlos.

---

## 6. Comandos útiles de Skills CLI

```bash
# Buscar
npx skills find nextjs
npx skills find ai agent
npx skills find prisma migrate
npx skills find twilio voice

# Instalar en Cursor (proyecto)
npx skills add vercel-labs/next-skills --skill next-best-practices -a cursor -y

# Instalar global (todos los proyectos)
npx skills add vercel-labs/agent-skills --skill react-best-practices -g -a cursor -y

# Listar skills de un repo
npx skills add vercel-labs/agent-skills --list

# Actualizar
npx skills check && npx skills update
```

**Nota:** Si `npx skills` falla con `ENOSPC`, libera espacio en disco antes de instalar.

---

## 7. Secuencia recomendada de trabajo

```mermaid
flowchart LR
  docs[Docs sincronizados] --> skillsCore[Skills Next + Prisma]
  skillsCore --> producto[Mantener dominio src/domain]
  producto --> agent0[Agente Fase 0]
  agent0 --> agent1[Agente Fase 1 reasoning]
  agent1 --> channels[Canales texto y voz]
```

1. **Mantener** `src/domain/` como única fuente de verdad de negocio.
2. **Instalar** skills núcleo Next.js + React (sección 3.1).
3. **Implementar** Agente Fase 0 con skills `ai-sdk` + `ai-gateway`.
4. **No saltar** a voz (Fase 3) sin Fase 1 estable.

---

## 8. Variables de entorno por capa

| Capa | Variables |
|------|-----------|
| Core | `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL` |
| Email / cron | `RESEND_API_KEY`, `CRON_SECRET` |
| Stripe | `STRIPE_*`, `MARKETPLACE_PLATFORM_FEE_BPS` |
| Google geo | `GOOGLE_MAPS_API_KEY`, `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, `NEXT_PUBLIC_APP_URL` |
| Integraciones | `INTEGRATION_WEBHOOK_SECRET`, `TWILIO_*`, `SQUARE_*`, `HOLDED_API_KEY` |
| Agente (futuro) | `GOOGLE_GENERATIVE_AI_API_KEY`, `OPENAI_API_KEY`, `AI_GATEWAY_URL` |

Referencia completa: [`.env.example`](../.env.example).

---

## 9. Próximos pasos

| Prioridad | Acción |
|-----------|--------|
| 1 | Liberar espacio en disco si `npx skills` o `npm run build` fallan |
| 2 | Instalar skills núcleo (sección 3.1) |
| 3 | Sincronizar [`ARCHITECTURE.md`](ARCHITECTURE.md) con capacidades 3+ (geo, loyalty, webhooks) |
| 4 | Iniciar **Agente Fase 0** según [`AI-AGENT-ROADMAP.md`](AI-AGENT-ROADMAP.md) |

---

*Generado como índice de arquitectura + skills. Actualizar cuando se complete Fase 0 del agente o se añadan nuevos plugins.*
