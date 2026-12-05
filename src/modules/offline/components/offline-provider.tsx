"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CloudOff, RefreshCw } from "lucide-react";
import { OfflineUserContext, useOfflineJobs, useOnline } from "@/core/offline/hooks";
import { readJobs, removeJob, type OfflineJob } from "@/core/offline/queue";
import type { ActionResult } from "@/core/errors/result";
import { removeLiveEvent, saveLiveEvent } from "@/modules/coach/actions";
import { saveAttendance } from "@/modules/training/actions";

function send(job: OfflineJob): Promise<ActionResult<unknown>> {
  switch (job.kind) {
    case "attendance":
      return saveAttendance(job.payload);
    case "live-event":
      return saveLiveEvent(job.payload);
    case "live-delete":
      return removeLiveEvent(job.payload);
  }
}

/**
 * The club app's offline layer: registers the service worker (pages kept
 * for use without signal), sends the queued changes as soon as there is
 * connection, and shows a small notice while something is pending.
 */
export function OfflineProvider({ userId, children }: { userId: string | null; children: React.ReactNode }) {
  const online = useOnline();
  const jobs = useOfflineJobs();
  const mine = jobs.filter((j) => j.userId === userId);
  const [sending, setSending] = useState(false);
  const [notices, setNotices] = useState<string[]>([]);
  const busy = useRef(false);
  const router = useRouter();

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !window.isSecureContext) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
  }, []);

  const flush = useCallback(async () => {
    if (busy.current || !userId || !navigator.onLine) return;
    const pending = readJobs().filter((j) => j.userId === userId);
    if (pending.length === 0) return;
    busy.current = true;
    setSending(true);
    const found: string[] = [];
    let sent = 0;
    try {
      for (const job of pending) {
        let result: ActionResult<unknown>;
        try {
          result = await send(job);
        } catch {
          break; // No connection after all: try again later, in the same order.
        }
        removeJob(job.id);
        sent++;
        if (!result.ok) found.push(`${job.label}: ${result.error}`);
        else if (job.kind === "attendance" && result.message && result.message !== "Lista guardada.") found.push(`${job.label}: ${result.message}`);
      }
    } finally {
      busy.current = false;
      setSending(false);
    }
    if (found.length) setNotices((n) => [...n, ...found]);
    if (sent > 0) router.refresh();
  }, [userId, router]);

  useEffect(() => {
    if (!online || mine.length === 0) return;
    const first = window.setTimeout(() => void flush(), 0);
    const id = window.setInterval(() => void flush(), 20_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [online, mine.length, flush]);

  const show = !online || mine.length > 0 || notices.length > 0;
  const n = mine.length;

  return (
    <OfflineUserContext.Provider value={userId}>
      {children}
      {show ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 md:bottom-6 print:hidden">
          <div role="status" aria-live="polite" className="pointer-events-auto grid max-w-xl gap-2 rounded-2xl bg-foreground px-5 py-3 text-background shadow-lg">
            {!online || n > 0 ? (
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {!online ? <CloudOff className="size-4 shrink-0" aria-hidden /> : <RefreshCw className={sending ? "size-4 shrink-0 animate-spin motion-reduce:animate-none" : "size-4 shrink-0"} aria-hidden />}
                <span>
                  {!online
                    ? n > 0
                      ? `Sin conexión · ${n} ${n === 1 ? "cambio guardado" : "cambios guardados"} en el móvil. Se enviarán solos.`
                      : "Sin conexión. La lista y el directo siguen funcionando: se guardan en el móvil."
                    : sending
                      ? `Enviando ${n} ${n === 1 ? "cambio" : "cambios"}…`
                      : `${n} ${n === 1 ? "cambio pendiente" : "cambios pendientes"} de enviar.`}
                </span>
                {online && n > 0 && !sending ? (
                  <button type="button" onClick={() => void flush()} className="underline underline-offset-4">
                    Enviar ahora
                  </button>
                ) : null}
              </p>
            ) : null}
            {notices.length > 0 ? (
              <div className="grid gap-1 text-sm">
                {notices.map((t, i) => (
                  <p key={i}>{t}</p>
                ))}
                <button type="button" onClick={() => setNotices([])} className="justify-self-start underline underline-offset-4">
                  Entendido
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </OfflineUserContext.Provider>
  );
}
