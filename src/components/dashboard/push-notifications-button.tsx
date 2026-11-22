"use client";

import { useCallback, useEffect, useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Bell, BellOff, BellRing, Check } from "lucide-react";
import {
  getPushStatus,
  sendTestPush,
  subscribePush,
  unsubscribePush,
  updatePushPreferences,
} from "@/app/actions/push";
import {
  DEFAULT_PUSH_PREFERENCES,
  PUSH_PREFERENCE_LABELS,
  type PushPreferenceFlags,
} from "@/domain/push/events";
import { Button } from "@/components/ui/button";

type UiState =
  | "loading"
  | "not-configured"
  | "unsupported"
  | "ios-install"
  | "denied"
  | "inactive"
  | "active";

const STATE_TEXT: Record<UiState, string> = {
  loading: "Comprobando…",
  "not-configured": "No disponibles en este servidor",
  unsupported: "No soportadas en este navegador",
  "ios-install":
    "En iPhone/iPad, añade la app a la pantalla de inicio (Compartir → Añadir a pantalla de inicio) y ábrela desde allí.",
  denied:
    "Bloqueadas. Permite las notificaciones para este sitio en los ajustes del navegador.",
  inactive: "Desactivadas en este dispositivo",
  active: "Activas en este dispositivo",
};

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(normalized);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function isIos() {
  const ua = navigator.userAgent;
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (ua.includes("Macintosh") && navigator.maxTouchPoints > 1)
  );
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function pushSupported() {
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

async function registerWorker() {
  const registration = await navigator.serviceWorker.register("/sw.js", {
    scope: "/",
    updateViaCache: "none",
  });
  await navigator.serviceWorker.ready;
  return registration;
}

function sameKey(sub: PushSubscription, key: Uint8Array) {
  const current = sub.options.applicationServerKey;
  if (!current) return false;
  const a = new Uint8Array(current);
  return a.length === key.length && a.every((v, i) => v === key[i]);
}

async function detectState(publicKey: string | null): Promise<{
  state: UiState;
  preferences: PushPreferenceFlags;
}> {
  const preferences = { ...DEFAULT_PUSH_PREFERENCES };
  if (!publicKey) return { state: "not-configured", preferences };
  if (!pushSupported()) {
    return {
      state: isIos() && !isStandalone() ? "ios-install" : "unsupported",
      preferences,
    };
  }
  if (Notification.permission === "denied") {
    return { state: "denied", preferences };
  }

  const registration = await registerWorker();
  const sub = await registration.pushManager.getSubscription();
  const status = await getPushStatus(sub?.endpoint ?? null);
  return {
    state:
      sub && status.subscribed && Notification.permission === "granted"
        ? "active"
        : "inactive",
    preferences: status.preferences,
  };
}

export function PushNotificationsButton({
  publicKey,
}: {
  publicKey: string | null;
}) {
  const [state, setState] = useState<UiState>("loading");
  const [prefs, setPrefs] = useState<PushPreferenceFlags>(
    DEFAULT_PUSH_PREFERENCES,
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    detectState(publicKey)
      .then((result) => {
        if (cancelled) return;
        setState(result.state);
        setPrefs(result.preferences);
      })
      .catch(() => {
        if (!cancelled) setState("unsupported");
      });
    return () => {
      cancelled = true;
    };
  }, [publicKey]);

  const activate = useCallback(async () => {
    if (!publicKey) return;
    setBusy(true);
    setMessage(null);
    try {
      // En iOS el permiso debe pedirse directamente desde el gesto del usuario.
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "inactive");
        return;
      }
      const registration = await registerWorker();
      const key = urlBase64ToUint8Array(publicKey);
      let sub = await registration.pushManager.getSubscription();
      if (sub && !sameKey(sub, key)) {
        await sub.unsubscribe();
        sub = null;
      }
      sub ??= await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: key,
      });
      const json = sub.toJSON();
      await subscribePush({
        endpoint: sub.endpoint,
        keys: { p256dh: json.keys?.p256dh ?? "", auth: json.keys?.auth ?? "" },
      });
      setState("active");
    } catch {
      setMessage("No se pudieron activar las notificaciones.");
    } finally {
      setBusy(false);
    }
  }, [publicKey]);

  const deactivate = useCallback(async () => {
    setBusy(true);
    setMessage(null);
    try {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const sub = await registration?.pushManager.getSubscription();
      if (sub) await unsubscribePush(sub.endpoint);
      setState("inactive");
    } catch {
      setMessage("No se pudieron desactivar las notificaciones.");
    } finally {
      setBusy(false);
    }
  }, []);

  const togglePref = useCallback(
    async (key: keyof PushPreferenceFlags, value: boolean) => {
      const next = { ...prefs, [key]: value };
      setPrefs(next);
      try {
        await updatePushPreferences(next);
      } catch {
        setPrefs(prefs);
        setMessage("No se pudieron guardar las preferencias.");
      }
    },
    [prefs],
  );

  const test = useCallback(async () => {
    setBusy(true);
    setMessage(null);
    try {
      const result = await sendTestPush();
      setMessage(
        result.sent > 0
          ? "Notificación de prueba enviada."
          : "No hay dispositivos activos para enviar la prueba.",
      );
    } catch {
      setMessage("No se pudo enviar la prueba.");
    } finally {
      setBusy(false);
    }
  }, []);

  const Icon =
    state === "active" ? BellRing : state === "inactive" ? Bell : BellOff;

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button
          size="sm"
          variant="outline"
          aria-label={`Notificaciones push: ${STATE_TEXT[state]}`}
          title={STATE_TEXT[state]}
        >
          <Icon className="h-4 w-4" aria-hidden />
          <span className="hidden xl:inline">Notificaciones push</span>
          <span
            aria-hidden
            className="h-2 w-2 rounded-full"
            style={{
              backgroundColor:
                state === "active"
                  ? "var(--teal)"
                  : state === "denied"
                    ? "#dc2626"
                    : "var(--line-strong)",
            }}
          />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-50 w-[min(20rem,calc(100vw-1.5rem))] rounded-xl border p-3 shadow-lg"
          style={{
            backgroundColor: "var(--surface, #fff)",
            borderColor: "var(--line)",
            color: "var(--ink)",
          }}
        >
          <p className="text-sm font-semibold">Notificaciones push</p>
          <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
            {STATE_TEXT[state]}
          </p>

          {(state === "inactive" || state === "active") && (
            <div className="mt-3 flex gap-2">
              {state === "inactive" ? (
                <Button size="sm" disabled={busy} onClick={activate}>
                  Activar en este dispositivo
                </Button>
              ) : (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={deactivate}
                  >
                    Desactivar
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={test}
                  >
                    Enviar prueba
                  </Button>
                </>
              )}
            </div>
          )}

          {state !== "not-configured" && state !== "loading" && (
            <>
              <DropdownMenu.Separator
                className="my-3 h-px"
                style={{ backgroundColor: "var(--line)" }}
              />
              <DropdownMenu.Label
                className="mb-1 text-[0.65rem] font-semibold uppercase tracking-[0.16em]"
                style={{ color: "var(--muted-2)" }}
              >
                Avisarme de
              </DropdownMenu.Label>
              {(
                Object.keys(PUSH_PREFERENCE_LABELS) as Array<
                  keyof PushPreferenceFlags
                >
              ).map((key) => (
                <DropdownMenu.CheckboxItem
                  key={key}
                  checked={prefs[key]}
                  onSelect={(e) => e.preventDefault()}
                  onCheckedChange={(checked) => togglePref(key, checked === true)}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-[var(--bg-2)]"
                >
                  <span
                    className="flex h-4 w-4 items-center justify-center rounded border"
                    style={{ borderColor: "var(--line-strong)" }}
                  >
                    <DropdownMenu.ItemIndicator>
                      <Check className="h-3 w-3" />
                    </DropdownMenu.ItemIndicator>
                  </span>
                  {PUSH_PREFERENCE_LABELS[key]}
                </DropdownMenu.CheckboxItem>
              ))}
            </>
          )}

          {message && (
            <p className="mt-3 text-xs" role="status" style={{ color: "var(--muted)" }}>
              {message}
            </p>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
