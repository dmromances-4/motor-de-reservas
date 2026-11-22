import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { AuthShell } from "@/components/auth/auth-shell";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { rateLimit } from "@/lib/rate-limit";
import { clientIpFromHeaders } from "@/lib/security-log";
import {
  CHANNEL_LABELS,
  inspectUnsubscribeToken,
  unsubscribeGuest,
} from "@/domain/marketing/unsubscribe";

export const metadata = { title: "Darse de baja", referrer: "no-referrer", robots: { index: false } };

type Props = {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/**
 * Página pública de baja de comunicaciones comerciales (enlace de cada
 * campaña). Pide un clic de confirmación para que los antivirus del correo,
 * que abren los enlaces, no den de baja a nadie por error; la baja sin
 * confirmación es la de la cabecera List-Unsubscribe (/api/unsubscribe).
 */
export default async function UnsubscribePage({ params, searchParams }: Props) {
  const { token } = await params;
  const { hecho } = await searchParams;
  const info = await inspectUnsubscribeToken(token);

  if (!info) {
    return (
      <AuthShell title="Enlace no válido">
        <FormAlert tone="error">
          No hemos podido reconocer este enlace de baja. Copia el enlace completo del email o escribe directamente al
          restaurante para que te dé de baja.
        </FormAlert>
      </AuthShell>
    );
  }

  const channel = CHANNEL_LABELS[info.target.channel];

  async function confirm(formData: FormData) {
    "use server";
    const ip = clientIpFromHeaders(await headers());
    if (!rateLimit(`unsubscribe:ip:${ip}`, 60, 60 * 60 * 1000).success) {
      redirect(`/baja/${encodeURIComponent(token)}?hecho=limite`);
    }
    const all = formData.get("todo") === "1";
    const result = await unsubscribeGuest({ token, allChannels: all, via: "page" });
    redirect(`/baja/${encodeURIComponent(token)}?hecho=${result.ok ? (all ? "todo" : "1") : "error"}`);
  }

  if (hecho === "limite" || hecho === "error") {
    return (
      <AuthShell title="No se ha podido completar la baja">
        <FormAlert tone="error">
          {hecho === "limite"
            ? "Demasiados intentos seguidos. Espera unos minutos y vuelve a probar."
            : "Ha ocurrido un error. Vuelve a abrir el enlace del email."}
        </FormAlert>
      </AuthShell>
    );
  }

  if (info.alreadyUnsubscribed && info.otherChannels.length === 0) {
    return (
      <AuthShell title="Baja confirmada">
        <FormAlert tone="success">
          {hecho === "todo"
            ? `Ya no recibirás comunicaciones comerciales de ${info.venueName} por ningún canal.`
            : `Ya no recibirás comunicaciones comerciales de ${info.venueName} por ${channel}.`}
        </FormAlert>
        <p className="mt-4 text-sm text-[var(--muted)]">
          Seguirás recibiendo los mensajes sobre tus reservas (confirmaciones y recordatorios), que no son publicidad.
        </p>
      </AuthShell>
    );
  }

  const others = info.otherChannels.map((c) => CHANNEL_LABELS[c]).join(" y ");
  return (
    <AuthShell
      title={info.alreadyUnsubscribed ? "Baja confirmada" : "Darse de baja"}
      subtitle={info.venueName}
    >
      <div className="space-y-4">
        {info.alreadyUnsubscribed ? (
          <FormAlert tone="success">
            Ya no recibirás comunicaciones comerciales de {info.venueName} por {channel}.
          </FormAlert>
        ) : (
          <p className="text-sm text-[var(--ink)]">
            ¿Quieres dejar de recibir comunicaciones comerciales de <strong>{info.venueName}</strong> por {channel}?
          </p>
        )}
        <form action={confirm} className="space-y-3">
          {!info.alreadyUnsubscribed && (
            <Button type="submit" className="w-full">
              Darme de baja de {channel}
            </Button>
          )}
          {info.otherChannels.length > 0 && (
            <Button type="submit" name="todo" value="1" variant="outline" className="w-full whitespace-normal">
              {info.alreadyUnsubscribed ? `Darme de baja también de ${others}` : "Darme de baja de todos los canales"}
            </Button>
          )}
        </form>
        <p className="text-xs text-[var(--muted)]">
          Seguirás recibiendo los mensajes sobre tus reservas (confirmaciones y recordatorios), que no son publicidad.
        </p>
      </div>
    </AuthShell>
  );
}
