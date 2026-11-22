# Roadmap de producto

Hecho (2026-11-20): estados de sala + "Atendido por" + ocupación por turno, 9 correos editables + reconfirmación, CRM de clientes (etiquetas, consentimiento, CSV), push web para el equipo (PWA). Desplegado en https://reservas.malesinfluencies.com.

## Antes de abrir a restaurantes reales (lista de lanzamiento, 2026-11-22)

### Críticos
1. **Copias de seguridad automáticas de la base de producción.** Hoy solo hay volcados manuales (`/srv/data/backups/manual/`). Falta el cron de backup diario con rotación y una **copia fuera de casa** (off-site, cifrada). Si se rompe el disco del homelab, se pierden las reservas de los restaurantes. Probar también la restauración.
2. **Punto único de fallo en casa.** App, base y túnel de Cloudflare corren en el homelab y dependen de la luz y la fibra de casa (y el NAS es otro punto único de fallo del túnel). Un corte deja a los restaurantes sin reservas. Valorar un VPS para producción o, como mínimo, un plan de contingencia (réplica en caliente o página de reservas de emergencia). Encaja con el punto 6 (bloqueos de LaLiga).
3. **Monitorización y alertas.** Comprobación de disponibilidad externa que avise (web, widget, `/api/availability`), registro de errores tipo Sentry, y alertas de los crons (recordatorios, reconfirmaciones, crm-sync) y del espacio en disco.
4. **Contrato de encargado del tratamiento (RGPD) con cada restaurante.** La plataforma trata los datos de sus clientes por cuenta del restaurante: hace falta el contrato de encargado, aceptado en el alta junto a las **condiciones del servicio** y el aviso legal.

### Importantes
5. **Baja en los emails de campaña.** Todo envío comercial debe llevar un enlace de baja que funcione y que actualice el consentimiento del cliente (`Guest.marketing*`, evento en la timeline del CRM). Verificar que todas las campañas lo incluyen.
6. **Verificar el email en el alta con contraseña.** Hoy no se verifica: el riesgo con Google ya está mitigado (8ba7699), pero entran cuentas con emails falsos o ajenos. Enviar enlace de verificación y limitar funciones hasta verificar.
7. **Probar en producción un pago real de punta a punta** con la tarjeta de test de Stripe cuando esté desplegado el widget con depósitos (checkout → webhook → reserva con depósito pagado).
8. **Dominio propio del producto.** Ahora vive en `malesinfluencies.com` (dominio personal). Cambiarlo más tarde obliga a rehacer el OAuth de Google, el dominio de Resend y los widgets ya incrustados en webs de restaurantes. Decidirlo antes de lanzar; encaja con la solución a LaLiga (punto 6).
9. **Piloto con 1–2 restaurantes reales** antes de abrirlo, para detectar lo que la demo no enseña.

### Menos urgente
10. **Soporte y ayuda:** canal de contacto para restaurantes y una guía de uso mínima.
11. **Precio y forma de cobro de los primeros restaurantes:** aunque la facturación automática quede para después (punto 7 de "Próximo"), hay que decidir cuánto y cómo pagan.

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

### 5. Reservas desde Google (Google Business Profile + Reserve with Google)
- Objetivo: que cada restaurante conecte su ficha de Google Business Profile y que **sus horas disponibles aparezcan en su perfil de Google (Búsqueda y Maps)** con el botón "Reservar mesa", reservando directamente en nuestro motor. Es lo que ya ofrecen CoverManager, TheFork o Restoo.
- Dos niveles:
  1. **Enlace de reserva** (rápido): con la API de Google Business Profile, tras OAuth del restaurante con su cuenta de Google, poner en su ficha el enlace "Reservar" apuntando a nuestro widget (`/book/<slug>`). Sirve también para sincronizar horarios y cierres (enlaza con el punto 3).
  2. **Reserve with Google / Actions Center, integración completa** (horas dentro de Google): hay que darse de alta como **partner de reservas de Google** (proceso de solicitud y aprobación de Google). Implica:
     - Feeds diarios a Google: locales (merchants), servicios y disponibilidad por franja.
     - Un **booking server** propio que implemente la API de Google: health check, consulta de disponibilidad en tiempo real (BatchAvailabilityLookup), crear, modificar y cancelar reserva; y notificaciones en tiempo real a Google cuando cambia la disponibilidad o una reserva.
     - Todo sobre el motor de disponibilidad (`availability/engine.ts`) y `reservations/service.ts`, con canal de origen `GOOGLE` para medirlo.
     - Pruebas en el entorno sandbox de Google y certificación antes de salir.
- Dependencias: proyecto de Google Cloud `motor-de-reservas-515415` (ya creado, con OAuth), API pública/webhooks de la rama `feat/v2-api`, y requisitos de calidad de Google (disponibilidad fiable, políticas de cancelación claras).
- Primer paso: solicitar el alta como partner de Reserve with Google / Actions Center y, mientras, implementar el nivel 1.

### 6. Resistencia a los bloqueos de IPs de Cloudflare (LaLiga) — antes de abrir a restaurantes reales
- Problema (visto el 2026-11-21, sábado noche): durante los partidos, operadores españoles bloquean rangos enteros de IPs de Cloudflare por órdenes de LaLiga contra el fútbol pirata. Las IPs de `malesinfluencies.com` (188.114.96.5/97.5) dejan de responder y **ni la web, ni el panel, ni el widget de reservas cargan** para clientes de esos operadores, aunque la app y el túnel funcionen bien (por otra IP de Cloudflare, p. ej. 104.21.0.1, carga).
- Impacto: un restaurante pierde reservas justo en horas punta de fin de semana; mala imagen del producto.
- Opciones a valorar:
  1. **Dominio propio del producto** y servir el widget público y la API de disponibilidad desde un proveedor/CDN con IPs no compartidas con el resto de Cloudflare (o un plan de Cloudflare con IPs dedicadas).
  2. **Origen de respaldo fuera de Cloudflare** (otra CDN o un VPS con IP propia) para `/book/*`, `/api/availability` y `/api/reservations`, con conmutación por DNS si se detecta el bloqueo.
  3. **Monitorización**: comprobación periódica desde una red española (p. ej. el propio homelab con `curl --resolve` a las IPs del dominio) que avise cuando empiece un bloqueo.
- Diagnóstico rápido: `curl --resolve reservas.malesinfluencies.com:443:104.21.0.1 https://reservas.malesinfluencies.com/login` → si da 200 y por las IPs del DNS no conecta, es bloqueo del operador.

### 7. Monetización: saldo, facturación y periodo de prueba (no necesario para el lanzamiento)
- **Saldo prepago para campañas**: cada restaurante recarga saldo (monedero) con Stripe y las campañas de email/SMS/WhatsApp lo consumen por envío. Movimientos de saldo (recargas, consumos, ajustes, devoluciones) con historial visible, aviso de saldo bajo, recarga automática opcional y bloqueo del envío si no hay saldo suficiente (estimación del coste antes de lanzar la campaña). Enlaza con `src/domain/marketing/` y las campañas existentes.
- **Facturación de la suscripción** con dos modalidades por restaurante:
  - **Al contado**: cobro por adelantado con tarjeta o SEPA (Stripe Billing / suscripción) al empezar cada periodo.
  - **A mes vencido**: se acumula el uso del mes (plan + comisiones de marketplace + extras) y se factura el día 1 del mes siguiente, con domiciliación SEPA o transferencia; recordatorios y suspensión controlada si hay impago.
  - Facturas numeradas y legales (datos fiscales del restaurante, NIF, IVA), descargables en PDF desde el panel y enviadas por email; panel de super admin con estado de cobro de cada cliente.
- **Periodo de prueba sin datos bancarios**: alta y uso completo durante X días sin pedir tarjeta; contador visible en el panel, avisos antes de que acabe y, al terminar, se pide el método de pago para seguir (las reservas ya hechas se respetan; el widget se pausa con un mensaje claro si no se activa). Encaja con el asistente de onboarding.
- Dependencias: Stripe en modo real (cuenta a nombre del negocio), textos legales/condiciones del servicio, decisión de precios y planes.

## Pendiente técnico
- Traducción al inglés (i18n) de toda la UI.
- Pantalla de ajustes para `Venue.groupRequestMinPartySize` (hoy manda el umbral de Comunicaciones; la columna de Venue es solo respaldo) — o eliminar la columna.
- Reasignar mesa desde el mapa de sala (se perdió en `feat/sala-estados-camarero`).
- Probar push en iPhone (PWA instalada) y Android reales.
