/* Service worker del dashboard: notificaciones push para el equipo.
 * Se sirve desde /sw.js (scope "/") sin caché (ver next.config.ts). */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Motor de Reservas", body: event.data ? event.data.text() : "" };
  }

  const title = data.title || "Motor de Reservas";
  const options = {
    body: data.body || "",
    icon: "/icons/icon-192.png",
    badge: "/icons/badge-96.png",
    tag: data.tag,
    renotify: Boolean(data.tag),
    data: { url: data.url || "/dashboard", reservationId: data.reservationId },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(
    (event.notification.data && event.notification.data.url) || "/dashboard",
    self.location.origin,
  ).href;

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      // Reutiliza una pestaña/PWA abierta de la app si la hay.
      for (const client of windows) {
        if (new URL(client.url).origin === self.location.origin) {
          try {
            await client.focus();
            if ("navigate" in client) {
              await client.navigate(target);
            }
            return;
          } catch {
            // Si no se puede navegar, abrimos una ventana nueva.
          }
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});

// Si el navegador rota la suscripción, el cliente la volverá a registrar
// al abrir el dashboard (ver push-notifications-button.tsx).
self.addEventListener("pushsubscriptionchange", () => {});
