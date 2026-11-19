"use client";

import { useMemo, useState, useTransition } from "react";
import { FormMessage } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/core/errors/result";
import { cn } from "@/lib/utils";
import { saveAttendance } from "../actions";
import { ATTENDANCE_LABELS, ATTENDANCE_STATUSES, type AttendanceStatus } from "../catalog";

type Row = { player_id: string; first_name: string; last_name: string; rsvp: "yes" | "no" | null; attendance: AttendanceStatus | null };

/**
 * Taking attendance on a phone: one row per player, four large buttons,
 * "all present" and one save. Players whose family said they would not
 * come start as "excused".
 */
export function AttendanceTaker({ slug, sessionId, roster }: { slug: string; sessionId: string; roster: Row[] }) {
  const initial = useMemo(
    () => Object.fromEntries(roster.map((r) => [r.player_id, r.attendance ?? (r.rsvp === "no" ? "excused" : "present")])) as Record<string, AttendanceStatus>,
    [roster],
  );
  const [marks, setMarks] = useState(initial);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  const recorded = roster.some((r) => r.attendance);
  const counts = ATTENDANCE_STATUSES.map((s) => [s, Object.values(marks).filter((m) => m === s).length] as const);

  if (roster.length === 0) return <p className="text-lg text-muted-foreground">No hay jugadores en este grupo.</p>;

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
              {r.rsvp === "no" ? <span className="text-sm text-muted-foreground">La familia avisó de que no venía</span> : null}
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
                      on
                        ? s === "absent"
                          ? "bg-destructive text-background"
                          : "bg-foreground text-background"
                        : "text-muted-foreground ring-1 ring-border hover:text-foreground",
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
    </div>
  );
}
