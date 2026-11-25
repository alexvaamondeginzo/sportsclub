"use client";

import { useActionState } from "react";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { saveFantasyProfile } from "../actions";
import { POSITIONS } from "../catalog";

export function FantasyProfileForm({
  slug,
  playerId,
  initial,
  joined,
}: {
  slug: string;
  playerId: string;
  initial: { alias: string; dorsal: number | null; position: string | null };
  joined: boolean;
}) {
  const [state, action] = useActionState(saveFantasyProfile, null);
  return (
    <form action={action} className="grid gap-6" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="playerId" value={playerId} />
      <div className="grid gap-6 sm:grid-cols-3">
        <TextField name="alias" label="Alias" defaultValue={initial.alias} required maxLength={20} autoComplete="off" state={state} />
        <TextField name="dorsal" label="Dorsal" type="number" min={0} max={99} inputMode="numeric" optional defaultValue={initial.dorsal ?? ""} state={state} />
        <SelectField
          name="position"
          label="Posición"
          defaultValue={initial.position ?? ""}
          options={[{ value: "", label: "Elige…" }, ...POSITIONS.map((p) => ({ value: p.key, label: p.label }))]}
          state={state}
        />
      </div>
      <p className="text-sm text-muted-foreground">
        Fuera del club solo se ve tu alias. La posición cuenta desde el próximo partido y se puede cambiar una vez cada 30 días.
      </p>
      <FormMessage state={state} />
      <SubmitButton className="w-fit" pendingLabel="Guardando…">
        {joined ? "Guardar" : "Entrar en la liga"}
      </SubmitButton>
    </form>
  );
}
