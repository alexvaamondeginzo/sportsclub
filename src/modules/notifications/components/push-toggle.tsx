"use client";

import { useEffect, useState, useTransition } from "react";
import { Bell, BellOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { removePushSubscription, savePushSubscription } from "../actions";

type State = "loading" | "unsupported" | "install" | "denied" | "off" | "on";

const toKey = (b64: string) => {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

/**
 * «Avisos en este móvil»: turns Web Push on or off for this device. On an
 * iPhone it only works once the app is on the home screen, so it says so.
 */
export function PushToggle({ vapidKey }: { vapidKey: string | null }) {
  const [state, setState] = useState<State>("loading");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    let alive = true;
    (async () => {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
      let next: State;
      if (!vapidKey) next = "unsupported";
      else if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) next = ios && !standalone ? "install" : "unsupported";
      else if (Notification.permission === "denied") next = "denied";
      else {
        const reg = await navigator.serviceWorker.getRegistration("/");
        const sub = await reg?.pushManager.getSubscription();
        next = sub ? "on" : "off";
      }
      if (alive) setState(next);
    })().catch(() => alive && setState("unsupported"));
    return () => {
      alive = false;
    };
  }, [vapidKey]);

  const turnOn = () =>
    start(async () => {
      setMessage(null);
      try {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setState(permission === "denied" ? "denied" : "off");
          return;
        }
        const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(vapidKey as string) });
        const res = await savePushSubscription(sub.toJSON(), navigator.userAgent);
        setMessage((res.ok ? res.message : res.error) ?? null);
        setState(res.ok ? "on" : "off");
        if (!res.ok) await sub.unsubscribe();
      } catch {
        setMessage("No se han podido activar los avisos en este navegador.");
      }
    });

  const turnOff = () =>
    start(async () => {
      setMessage(null);
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setState("off");
      setMessage("Avisos desactivados en este dispositivo.");
    });

  if (state === "loading" || state === "unsupported") return null;
  return (
    <div className="panel grid gap-3 p-6">
      <p className="display flex items-center gap-2 text-2xl">
        {state === "on" ? <Bell className="size-6" aria-hidden strokeWidth={1.5} /> : <BellOff className="size-6" aria-hidden strokeWidth={1.5} />}
        Avisos en este móvil
      </p>
      {state === "install" ? (
        <p className="text-muted-foreground">
          En iPhone, primero añade la app a la pantalla de inicio (Compartir → «Añadir a pantalla de inicio») y ábrela desde allí. Luego vuelve aquí.
        </p>
      ) : state === "denied" ? (
        <p className="text-muted-foreground">Has bloqueado las notificaciones para esta web. Actívalas en los ajustes del navegador y vuelve aquí.</p>
      ) : (
        <>
          <p className="text-muted-foreground">
            {state === "on"
              ? "Te llegan los avisos del club, los cambios de entrenamiento, las convocatorias y los recordatorios de pago."
              : "Recibe al momento los avisos del club, los cambios de entrenamiento, las convocatorias y los recordatorios de pago."}
          </p>
          <div>
            {state === "on" ? (
              <Button variant="outline" onClick={turnOff} disabled={pending}>
                {pending ? "Un momento…" : "Desactivar en este móvil"}
              </Button>
            ) : (
              <Button onClick={turnOn} disabled={pending}>
                {pending ? "Un momento…" : "Activar avisos"}
              </Button>
            )}
          </div>
        </>
      )}
      {message ? (
        <p role="status" className="text-sm">
          {message}
        </p>
      ) : null}
    </div>
  );
}
