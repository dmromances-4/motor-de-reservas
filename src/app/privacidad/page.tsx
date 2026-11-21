import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Política de privacidad" };

type Props = { searchParams: Promise<{ local?: string }> };

/**
 * Política de privacidad de las reservas online. Si llega `?local=<slug>`
 * (enlace del widget) nombra al restaurante como responsable del tratamiento.
 */
export default async function PrivacyPage({ searchParams }: Props) {
  const { local } = await searchParams;
  const venue = local
    ? await prisma.venue.findUnique({
        where: { slug: local },
        select: { name: true, address: true, city: true, phone: true },
      })
    : null;
  const controller = venue?.name ?? "el restaurante en el que reservas";

  return (
    <main className="min-h-screen px-4 py-10" style={{ backgroundColor: "var(--bg-2)" }}>
      <article className="mx-auto max-w-2xl space-y-6 rounded-2xl bg-white p-6 text-sm leading-relaxed text-zinc-700 shadow-sm sm:p-10">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold text-zinc-900">Política de privacidad</h1>
          <p className="text-zinc-500">Reservas online{venue ? ` · ${venue.name}` : ""}</p>
        </header>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-900">Responsable del tratamiento</h2>
          <p>
            El responsable de tus datos es <strong>{controller}</strong>
            {venue?.address ? `, ${venue.address}` : ""}
            {venue?.city ? ` (${venue.city})` : ""}
            {venue?.phone ? `, teléfono ${venue.phone}` : ""}. Esta plataforma de reservas actúa como encargada del
            tratamiento por cuenta del restaurante.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-900">Qué datos tratamos y para qué</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>Gestionar tu reserva</strong>: nombre, email, teléfono, número de comensales, fecha, alergias,
              ocasión y notas. Base legal: la ejecución de la reserva que solicitas.
            </li>
            <li>
              <strong>Avisos de la reserva</strong>: confirmación, recordatorio, reconfirmación y cambios por email, SMS o
              WhatsApp. Base legal: la ejecución de la reserva.
            </li>
            <li>
              <strong>Alergias e intolerancias</strong>: solo para preparar tu visita con seguridad. Nos las facilitas
              voluntariamente.
            </li>
            <li>
              <strong>Comunicaciones comerciales</strong> (novedades, ofertas, eventos): solo si marcas la casilla
              correspondiente. Base legal: tu consentimiento, que puedes retirar en cualquier momento.
            </li>
            <li>
              <strong>Pagos y garantías</strong>: si la reserva requiere depósito o tarjeta en garantía, el pago lo
              procesa Stripe; no guardamos los datos de tu tarjeta.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-900">Conservación</h2>
          <p>
            Conservamos los datos de la reserva mientras seas cliente del restaurante y durante los plazos legales
            aplicables. Los datos de comunicaciones comerciales, hasta que retires tu consentimiento.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-900">Destinatarios</h2>
          <p>
            No cedemos tus datos a terceros salvo obligación legal. Usamos proveedores que tratan datos por nuestra
            cuenta (alojamiento, envío de emails y mensajes, pagos) con las garantías que exige el RGPD.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-900">Tus derechos</h2>
          <p>
            Puedes ejercer tus derechos de acceso, rectificación, supresión, oposición, limitación y portabilidad, y
            retirar tu consentimiento, contactando con {controller}. Cada email comercial incluye un enlace para darte
            de baja. También puedes reclamar ante la Agencia Española de Protección de Datos (www.aepd.es).
          </p>
        </section>
      </article>
    </main>
  );
}
