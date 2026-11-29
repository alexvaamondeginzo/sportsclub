"use client";

import { useActionState, useEffect, useState } from "react";
import { FormMessage, SubmitButton } from "@/components/forms/form-controls";
import { Label } from "@/components/ui/label";
import { addLiveEvent, finishLive } from "../actions";
import { liveMinute } from "../live";

const select =
  "field h-12 w-full cursor-pointer appearance-none bg-[image:var(--chevron)] bg-[length:18px] bg-[position:right_0_center] bg-no-repeat pr-8 pl-0 text-base text-foreground";

/** The coach's live panel: minute, who, and one button per thing that happens. */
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
  const [state, action] = useActionState(addLiveEvent, null);
  const [minute, setMinute] = useState(() => liveMinute(startedAt, new Date().getTime()));
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (touched) return;
    const id = window.setInterval(() => setMinute(liveMinute(startedAt, new Date().getTime())), 20_000);
    return () => window.clearInterval(id);
  }, [startedAt, touched]);

  return (
    <form action={action} className="grid gap-6" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="gameId" value={gameId} />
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
            <SubmitButton key={`for-${b.points}`} name="evt" value={`score|for|${b.points}`} size="lg">
              {b.label}
            </SubmitButton>
          ))}
        </div>
        <p className="text-sm font-semibold text-muted-foreground uppercase">Rival</p>
        <div className="flex flex-wrap gap-2">
          {scoreButtons.map((b) => (
            <SubmitButton key={`against-${b.points}`} name="evt" value={`score|against|${b.points}`} size="lg" variant="outline">
              {b.label} del rival
            </SubmitButton>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 pt-2">
          {cards ? (
            <>
              <SubmitButton name="evt" value="yellow" variant="outline">
                Amarilla
              </SubmitButton>
              <SubmitButton name="evt" value="red" variant="outline">
                Roja
              </SubmitButton>
            </>
          ) : null}
          <SubmitButton name="evt" value="sub" variant="outline">
            Cambio
          </SubmitButton>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="grid min-w-64 flex-1 content-start gap-1">
          <Label htmlFor="live-note">Nota</Label>
          <input id="live-note" name="note" maxLength={140} placeholder="Lesión, paradón, tiempo muerto…" className="field h-12 w-full" />
        </div>
        <SubmitButton name="evt" value="note" variant="outline">
          Apuntar nota
        </SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function FinishLiveForm({ slug, gameId, volleyball }: { slug: string; gameId: string; volleyball: boolean }) {
  const [state, action] = useActionState(finishLive, null);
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
      <SubmitButton variant="destructive" className="w-fit" pendingLabel="Terminando…">
        Terminar partido
      </SubmitButton>
    </form>
  );
}
