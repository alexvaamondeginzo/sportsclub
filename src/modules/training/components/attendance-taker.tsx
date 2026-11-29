"use client";

import { useActionState, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { FormMessage, SubmitButton, TextField } from "@/components/forms/form-controls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/core/errors/result";
import { cn } from "@/lib/utils";
import { addTrialPlayer, saveAttendance } from "../actions";
import { ATTENDANCE_LABELS, ATTENDANCE_STATUSES, type AttendanceStatus } from "../catalog";

type Row = {
  player_id: string;
  first_name: string;
  last_name: string;
  rsvp: "yes" | "no" | null;
  attendance: AttendanceStatus | null;
  trial?: boolean | null;
};

/** The colour of each answer once chosen: one glance tells who is missing. */
const ON: Record<AttendanceStatus, string> = {
  present: "bg-foreground text-background",
  late: "bg-[#f5b942] text-black",
  excused: "bg-muted text-foreground ring-1 ring-foreground/40",
  absent: "bg-destructive text-background",
};

/**
 * Taking attendance on a phone: one row per player, four large buttons,
 * "all present" and one save. Players whose family said they would not
 * come start as "excused". Someone who comes to try is added from here.
 */
export function AttendanceTaker({
  slug,
  sessionId,
  roster,
  canAdd,
  injured = {},
}: {
  slug: string;
  sessionId: string;
  roster: Row[];
  canAdd: boolean;
  /** Players injured right now: «Lesionado», with the expected return if known. */
  injured?: Record<string, string>;
}) {
  const initial = useMemo(
    () => Object.fromEntries(roster.map((r) => [r.player_id, r.attendance ?? (r.rsvp === "no" ? "excused" : "present")])) as Record<string, AttendanceStatus>,
    [roster],
  );
  const [chosen, setMarks] = useState<Record<string, AttendanceStatus>>({});
  // Rows added later (a player on trial) take their saved mark until touched.
  const marks = useMemo(() => ({ ...initial, ...chosen }), [initial, chosen]);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  const recorded = roster.some((r) => r.attendance);
  const counts = ATTENDANCE_STATUSES.map((s) => [s, Object.values(marks).filter((m) => m === s).length] as const);

  if (roster.length === 0)
    return (
      <div className="grid gap-8">
        <p className="text-lg text-muted-foreground">No hay jugadores en este grupo.</p>
        {canAdd ? <TrialForm slug={slug} sessionId={sessionId} /> : null}
      </div>
    );

  function save() {
    start(async () => {
      setResult(
        await saveAttendance({ slug, sessionId, entries: Object.entries(marks).map(([playerId, status]) => ({ playerId, status })) }),
      );
    });
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-muted-foreground">
          {counts
            .filter(([, n]) => n > 0)
            .map(([s, n]) => `${n} ${ATTENDANCE_LABELS[s].toLowerCase()}`)
            .join(" · ")}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setMarks(Object.fromEntries(roster.map((r) => [r.player_id, "present"])) as Record<string, AttendanceStatus>)}
        >
          Todos presentes
        </Button>
      </div>
      <ul className="border-t border-border">
        {roster.map((r) => (
          <li key={r.player_id} className="grid gap-3 border-b border-border py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
            <p className="min-w-0">
              <span className="display block truncate text-2xl">
                {r.last_name}, {r.first_name}
              </span>
              {r.trial ? <Badge variant="outline" className="mr-3">A prueba</Badge> : null}
              {r.rsvp === "no" ? <span className="text-sm text-muted-foreground">La familia avisó de que no venía</span> : null}
              {injured[r.player_id] ? <span className="block text-sm text-destructive">{injured[r.player_id]}</span> : null}
            </p>
            <div role="group" aria-label={`Asistencia de ${r.first_name} ${r.last_name}`} className="grid grid-cols-4 gap-1 md:w-[30rem]">
              {ATTENDANCE_STATUSES.map((s) => {
                const on = marks[r.player_id] === s;
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setMarks((m) => ({ ...m, [r.player_id]: s }))}
                    className={cn(
                      "display h-12 text-base transition-colors active:scale-[0.97]",
                      on ? ON[s] : "text-muted-foreground ring-1 ring-border hover:text-foreground",
                    )}
                  >
                    {ATTENDANCE_LABELS[s]}
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="button" size="lg" onClick={save} disabled={pending}>
          {pending ? "Guardando…" : recorded ? "Guardar cambios" : "Guardar lista"}
        </Button>
        <FormMessage state={result} />
      </div>
      {canAdd ? <TrialForm slug={slug} sessionId={sessionId} /> : null}
    </div>
  );
}

/** «Añadir jugador a prueba»: name, surname and an optional phone. */
function TrialForm({ slug, sessionId }: { slug: string; sessionId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(addTrialPlayer, null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);
  if (!open)
    return (
      <div className="grid gap-3">
        {state?.ok ? <FormMessage state={state} /> : null}
        <div>
          <Button type="button" variant="outline" onClick={() => setOpen(true)}>
            Añadir jugador a prueba
          </Button>
        </div>
      </div>
    );
  return (
    <form ref={form} action={action} className="panel grid gap-6 p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end" noValidate>
      <p className="text-muted-foreground md:col-span-4">
        Viene a probar: queda en este grupo como «a prueba» y presente. Desde su ficha lo das de alta cuando se quede.
      </p>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="sessionId" value={sessionId} />
      <TextField name="firstName" label="Nombre" required autoComplete="off" state={state} />
      <TextField name="lastName" label="Apellidos" required autoComplete="off" state={state} />
      <TextField name="phone" label="Teléfono de contacto" type="tel" autoComplete="off" state={state} />
      <div className="flex gap-2">
        <SubmitButton pendingLabel="Añadiendo…">Añadir</SubmitButton>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Cerrar
        </Button>
      </div>
      <div className="md:col-span-4">
        <FormMessage state={state} />
      </div>
    </form>
  );
}
