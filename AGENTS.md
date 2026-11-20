<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Documentación del proyecto

- Arquitectura: `docs/ARCHITECTURE.md`
- Skills + mapa de capas: `docs/SKILLS-AND-ARCHITECTURE.md`
- Roadmap de producto: `docs/ROADMAP.md`
- Agente IA (Fase 0+): `docs/AI-AGENT-ROADMAP.md`

Regla: la lógica de negocio vive en `src/domain/`; no duplicar anti-overbooking fuera de `availability/engine.ts` y `reservations/service.ts`.
