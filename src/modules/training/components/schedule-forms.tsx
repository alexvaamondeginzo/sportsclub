"use client";

import { cap } from "@/core/sports";
import { useActionState } from "react";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import { deleteSchedule, saveSchedule } from "../actions";
import { WEEKDAYS } from "../time";

type Option = { value: string; label: string };

export function ScheduleForm({
  slug,
  groupId,
  schedule,
  courts,
  today,
  place = "pista",
}: {
  slug: string;
  groupId: string;
  schedule?: { id: string; weekday: number; start_time: string; end_time: string; court_id: string | null; valid_from: string; valid_until: string | null };
  courts: Option[];
  today: string;
  /** The sport's word: «pista», «campo», «gimnasio». */
  place?: string;
}) {
  const [state, action] = useActionState(saveSchedule, null);
  return (
    <div className={schedule ? "grid gap-3 border-b border-border py-5" : "grid gap-3"}>
      <form action={action} className="grid gap-6 md:grid-cols-[minmax(0,1.2fr)_repeat(2,minmax(0,0.8fr))_minmax(0,1.6fr)] md:items-end" noValidate>
        <input type="hidden" name="slug" value={slug} />
        <input type="hidden" name="groupId" value={groupId} />
        {schedule ? <input type="hidden" name="scheduleId" value={schedule.id} /> : null}
        <SelectField name="weekday" label="Día" defaultValue={String(schedule?.weekday ?? 1)} options={WEEKDAYS.map((d, i) => ({ value: String(i + 1), label: d }))} />
        <TextField name="startTime" label="Empieza" type="time" defaultValue={schedule?.start_time.slice(0, 5) ?? "18:00"} required state={state} />
        <TextField name="endTime" label="Termina" type="time" defaultValue={schedule?.end_time.slice(0, 5) ?? "19:30"} required state={state} />
        <SelectField name="courtId" label={cap(place)} defaultValue={schedule?.court_id ?? ""} options={[{ value: "", label: `Sin ${place} asignad${place === "pista" ? "a" : "o"}` }, ...courts]} />
        <TextField name="validFrom" label="Desde" type="date" defaultValue={schedule?.valid_from ?? today} required state={state} />
        <TextField name="validUntil" label="Hasta (opcional)" type="date" defaultValue={schedule?.valid_until ?? ""} state={state} />
        <div className="flex gap-2 md:col-span-2">
          <SubmitButton variant={schedule ? "outline" : "default"} pendingLabel="Guardando…">
            {schedule ? "Guardar" : "Añadir horario"}
          </SubmitButton>
        </div>
      </form>
      {schedule ? (
        <form action={deleteSchedule}>
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="groupId" value={groupId} />
          <input type="hidden" name="scheduleId" value={schedule.id} />
          <Button type="submit" variant="ghost" size="sm">
            Quitar este horario
          </Button>
        </form>
      ) : null}
      <FormMessage state={state} />
    </div>
  );
}
