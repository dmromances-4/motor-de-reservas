# Roadmap de producto

Hecho (2026-11-20): estados de sala + "Atendido por" + ocupación por turno, 9 correos editables + reconfirmación, CRM de clientes (etiquetas, consentimiento, CSV), push web para el equipo (PWA). Desplegado en https://reservas.malesinfluencies.com.

## Próximo

### 1. Login con Google
- Proveedor `Google` de NextAuth v5 junto al de credenciales (`src/lib/auth.ts`), para staff y comensales (`AccountType`).
- Vincular con cuentas existentes por email verificado; crear usuario si no existe (comensal) o pasar por el alta de local (staff).
- Requiere OAuth client en Google Cloud (redirect `https://reservas.malesinfluencies.com/api/auth/callback/google`) y `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`.
- Botón "Continuar con Google" en `/login`, `/signup`, `/account/login` y `/account/signup`.

### 2. Recuperar contraseña
- "¿Has olvidado tu contraseña?" en los logins de staff y comensal.
- Token de un solo uso, con caducidad (p. ej. 1 h), guardado hasheado; email con enlace vía el servicio de notificaciones existente (plantilla propia).
- Página `/reset-password/[token]` para fijar la nueva; invalida sesiones y tokens anteriores. Respuesta neutra para no revelar si el email existe; rate limit (`src/lib/rate-limit.ts`).
- Depende de tener `RESEND_API_KEY` y un remitente con dominio verificado en producción.

### 3. Onboarding desde Google Business Profile
- Objetivo: alta de local en minutos clonando su ficha de Google.
- Ya existe una base: `src/domain/integrations/google-import-service.ts` (`importFromPlaceId`, Places API: nombre, dirección, coordenadas, fotos) usada desde Integraciones.
- Llevarlo al alta: buscador "Busca tu restaurante en Google" en la creación de local (`src/domain/venue/create-venue.ts`) → importar nombre, dirección, teléfono, web, horarios (→ `Service`/`ServiceSchedule`), fotos, categoría/cocina, rango de precio y valoración.
- Fase 2 (opcional): OAuth con la API de Business Profile para verificar que el usuario gestiona la ficha y sincronizar horarios/cierres; enlace "Reservar" de Google apuntando al widget.
- Requiere `GOOGLE_MAPS_API_KEY` con Places API (New) habilitada.

### 4. Integración con Bookline (agente de voz y WhatsApp)
- Objetivo: que los restaurantes que usan Bookline (asistente IA de voz/WhatsApp para hostelería) puedan usar nuestro motor como su plataforma de reservas, igual que hoy hacen con CoverManager, TheFork, ResDiary o Zenchef.
- Documentación: https://docs.bookline.ai/. API REST `https://api.bookline.ai/v1` (OpenAPI en `/v1/openapi.json`), autenticación con cabecera `apikey: bk_live_...` y scopes `ámbito:read|write`; paginación por cursor.
- La API pública es sobre todo de lectura (reservas, llamadas, chats, contactos, locales) y no documenta webhooks ni endpoints de disponibilidad o creación de reservas. Sus integraciones con plataformas de reservas están en https://docs.bookline.ai/integrations/booking-platforms/.
- Pasos:
  1. Contactar con Bookline (soporte@bookline.ai) para entrar como plataforma de reservas: qué contrato esperan de nuestro lado (consultar disponibilidad, crear/modificar/cancelar reservas, webhooks).
  2. Exponerlo sobre nuestra API pública `/api/v1` + API keys + webhooks firmados (rama `feat/v2-api`), respetando el motor de disponibilidad (`availability/engine.ts`) y marcando las reservas con su canal de origen (voz / WhatsApp).
  3. Opcional: importar desde su API (`GET /v1/bookings`, `/v1/contacts`) para unificar el CRM y medir reservas por canal en analítica.

## Pendiente técnico
- Traducción al inglés (i18n) de toda la UI.
- Pantalla de ajustes para `Venue.groupRequestMinPartySize` (hoy manda el umbral de Comunicaciones; la columna de Venue es solo respaldo) — o eliminar la columna.
- Reasignar mesa desde el mapa de sala (se perdió en `feat/sala-estados-camarero`).
- Probar push en iPhone (PWA instalada) y Android reales.
