"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { X } from "lucide-react";
import { FormMessage, SubmitButton } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { ActionResult } from "@/core/errors/result";
import { useOfflineJobs, useOfflineUser, useOnline } from "@/core/offline/hooks";
import { addJob, isNetworkFailure, pendingScore, removeJob, type LiveEventJob, type OfflineJob } from "@/core/offline/queue";
import { finishLive, removeLiveEvent, saveLiveEvent } from "../actions";
import { liveMinute } from "../live";

const select =
  "field h-12 w-full cursor-pointer appearance-none bg-[image:var(--chevron)] bg-[length:18px] bg-[position:right_0_center] bg-no-repeat pr-8 pl-0 text-base text-foreground";

const EVT_TEXT: Record<string, string> = { yellow: "Amarilla", red: "Roja", sub: "Cambio", note: "Nota" };

/** What a queued line says: «Gol · min 12», «Amarilla · min 30». */
function describe(evt: string, minute: number, scoreLabel: (points: number) => string): string {
  const [kind, side, points] = evt.split("|");
  const what = kind === "score" ? `${scoreLabel(Number(points))}${side === "against" ? " del rival" : ""}` : (EVT_TEXT[kind] ?? "Nota");
  return `${what} · min ${minute}`;
}

/** The coach's live panel: minute, who, and one button per thing that happens. Works without signal. */
export function LiveConsole({
  slug,
  gameId,
  startedAt,
  players,
  scoreButtons,
  cards,
}: {
  slug: string;
  gameId: string;
  startedAt: string;
  players: { value: string; label: string }[];
  scoreButtons: { label: string; points: number }[];
  cards: boolean;
}) {
  const userId = useOfflineUser();
  const jobs = useOfflineJobs();
  const form = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<ActionResult<unknown> | null>(null);
  const [, start] = useTransition();
  const [minute, setMinute] = useState(() => liveMinute(startedAt, new Date().getTime()));
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (touched) return;
    const id = window.setInterval(() => setMinute(liveMinute(startedAt, new Date().getTime())), 20_000);
    return () => window.clearInterval(id);
  }, [startedAt, touched]);
  const scoreLabel = (points: number) => scoreButtons.find((b) => b.points === points)?.label ?? `${points} puntos`;
  const queued = jobs.filter((j): j is LiveEventJob & OfflineJob => j.kind === "live-event" && j.userId === userId && j.payload.gameId === gameId);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const evt = submitter?.value ?? "";
    const data = new FormData(e.currentTarget);
    const text = (k: string) => {
      const v = data.get(k);
      return typeof v === "string" && v.trim() ? v.trim() : undefined;
    };
    const payload = {
      slug,
      gameId,
      eventId: crypto.randomUUID(),
      minute: Number(data.get("minute")),
      evt,
      playerId: text("playerId"),
      playerOutId: text("playerOutId"),
      note: text("note"),
    };
    // The same checks as the server, so nothing invalid waits on the phone.
    const [kind] = evt.split("|");
    if (!Number.isInteger(payload.minute) || payload.minute < 0 || payload.minute > 200) return setState({ ok: false, error: "El minuto va de 0 a 200." });
    if ((kind === "yellow" || kind === "red") && !payload.playerId) return setState({ ok: false, error: "Elige el jugador.", fieldErrors: { playerId: ["Elige el jugador."] } });
    if (kind === "sub" && (!payload.playerId || !payload.playerOutId || payload.playerId === payload.playerOutId))
      return setState({ ok: false, error: "Elige quién entra y quién sale." });
    if (kind === "note" && !payload.note) return setState({ ok: false, error: "Escribe la nota." });

    // Like after any form: the next thing starts blank (except the minute).
    const done = () => {
      for (const name of ["note", "playerId", "playerOutId"]) {
        const el = form.current?.elements.namedItem(name);
        if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) el.value = "";
      }
    };
    const keep = () => {
      if (!userId) return setState({ ok: false, error: "Sin conexión. Vuelve a intentarlo cuando tengas cobertura." });
      addJob({ kind: "live-event", userId, label: describe(evt, payload.minute, scoreLabel), payload });
      setState({ ok: true, message: "Sin conexión: apuntado en el móvil. Se enviará solo." });
      done();
    };
    if (!navigator.onLine) return keep();
    start(async () => {
      try {
        const r = await saveLiveEvent(payload);
        setState(r);
        if (r.ok) done();
      } catch (err) {
        if (isNetworkFailure(err)) keep();
        else setState({ ok: false, error: "No se ha podido apuntar. Vuelve a intentarlo." });
      }
    });
  }

  return (
    <form ref={form} onSubmit={submit} className="grid gap-6" noValidate>
      <div className="grid gap-6 sm:grid-cols-[8rem_1fr_1fr]">
        <div className="grid content-start gap-1">
          <Label htmlFor="live-minute">Minuto</Label>
          <input
            id="live-minute"
            name="minute"
            type="number"
            inputMode="numeric"
            min={0}
            max={200}
            value={minute}
            onChange={(e) => {
              setTouched(true);
              setMinute(Number(e.target.value));
            }}
            className="field figure h-12 w-full text-2xl tabular-nums"
          />
        </div>
        <div className="grid content-start gap-1">
          <Label htmlFor="live-player">Jugador</Label>
          <select id="live-player" name="playerId" defaultValue="" className={select}>
            <option value="">Sin elegir</option>
            {players.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        <div className="grid content-start gap-1">
          <Label htmlFor="live-out">Sale (en un cambio)</Label>
          <select id="live-out" name="playerOutId" defaultValue="" className={select}>
            <option value="">—</option>
            {players.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-3">
        <p className="text-sm font-semibold text-muted-foreground uppercase">Nosotros</p>
        <div className="flex flex-wrap gap-2">
          {scoreButtons.map((b) => (
            <Button key={`for-${b.points}`} type="submit" name="evt" value={`score|for|${b.points}`} size="lg">
              {b.label}
            </Button>
          ))}
        </div>
        <p className="text-sm font-semibold text-muted-foreground uppercase">Rival</p>
        <div className="flex flex-wrap gap-2">
          {scoreButtons.map((b) => (
            <Button key={`against-${b.points}`} type="submit" name="evt" value={`score|against|${b.points}`} size="lg" variant="outline">
              {b.label} del rival
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 pt-2">
          {cards ? (
            <>
              <Button type="submit" name="evt" value="yellow" variant="outline">
                Amarilla
              </Button>
              <Button type="submit" name="evt" value="red" variant="outline">
                Roja
              </Button>
            </>
          ) : null}
          <Button type="submit" name="evt" value="sub" variant="outline">
            Cambio
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="grid min-w-64 flex-1 content-start gap-1">
          <Label htmlFor="live-note">Nota</Label>
          <input id="live-note" name="note" maxLength={140} placeholder="Lesión, paradón, tiempo muerto…" className="field h-12 w-full" />
        </div>
        <Button type="submit" name="evt" value="note" variant="outline">
          Apuntar nota
        </Button>
      </div>
      <FormMessage state={state} />

      {queued.length > 0 ? (
        <div className="grid gap-2">
          <p className="text-sm font-semibold text-muted-foreground uppercase">En el móvil, pendiente de enviar</p>
          <ul className="border-t border-border">
            {queued.map((j) => (
              <li key={j.id} className="flex items-center justify-between gap-4 border-b border-border py-2">
                <span>{j.label}</span>
                <button
                  type="button"
                  onClick={() => removeJob(j.id)}
                  aria-label={`Quitar ${j.label}`}
                  className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </form>
  );
}

/** The big score, counting what is still on the phone. */
export function LiveScoreNumber({ gameId, serverFor, serverAgainst, isHome }: { gameId: string; serverFor: number; serverAgainst: number; isHome: boolean }) {
  const userId = useOfflineUser();
  const extra = pendingScore(useOfflineJobs().filter((j) => j.userId === userId), gameId);
  const f = serverFor + extra.for;
  const a = serverAgainst + extra.against;
  const [h, w] = isHome ? [f, a] : [a, f];
  return (
    <span className="figure text-7xl tabular-nums sm:text-8xl" aria-live="polite">
      {h}–{w}
    </span>
  );
}

/** Deletes a line of the feed; without signal, the deletion waits on the phone. */
export function DeleteLiveEventButton({
  slug,
  gameId,
  eventId,
  side,
  points,
  label,
}: {
  slug: string;
  gameId: string;
  eventId: string;
  side: "for" | "against" | null;
  points: number | null;
  label: string;
}) {
  const userId = useOfflineUser();
  const jobs = useOfflineJobs();
  const [pending, start] = useTransition();
  const waiting = jobs.some((j) => j.kind === "live-delete" && j.payload.eventId === eventId);
  if (waiting) return <span className="text-sm text-muted-foreground">Se borrará al volver la conexión</span>;
  const keep = () => {
    if (userId) addJob({ kind: "live-delete", userId, label: `Borrar «${label}»`, payload: { slug, gameId, eventId, side, points } });
  };
  return (
    <button
      type="button"
      disabled={pending}
      aria-label="Borrar esta línea"
      onClick={() => {
        if (!navigator.onLine) return keep();
        start(async () => {
          try {
            await removeLiveEvent({ slug, gameId, eventId });
          } catch (e) {
            if (isNetworkFailure(e)) keep();
          }
        });
      }}
      className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
    >
      <X className="size-4" aria-hidden />
    </button>
  );
}

export function FinishLiveForm({ slug, gameId, volleyball }: { slug: string; gameId: string; volleyball: boolean }) {
  const [state, action] = useActionState(finishLive, null);
  const online = useOnline();
  const waiting = useOfflineJobs().some((j) => (j.kind === "live-event" || j.kind === "live-delete") && j.payload.gameId === gameId);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="gameId" value={gameId} />
      <p className="max-w-3xl text-muted-foreground">
        {volleyball
          ? "Al terminar, el partido queda como jugado y se rellenan los puntos de cada jugador. El resultado por sets lo apuntas en la ficha del partido."
          : "Al terminar, el resultado y la ficha de cada jugador se rellenan con lo apuntado. Después lo puedes corregir en la ficha del partido."}
      </p>
      <FormMessage state={state} />
      {!online || waiting ? (
        <p className="text-sm text-muted-foreground">
          {!online ? "Para terminar el partido hace falta conexión." : "Espera a que se envíe lo apuntado en el móvil."}
        </p>
      ) : null}
      <SubmitButton variant="destructive" className="w-fit" pendingLabel="Terminando…" disabled={!online || waiting}>
        Terminar partido
      </SubmitButton>
    </form>
  );
}
