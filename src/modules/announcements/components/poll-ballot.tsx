"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/forms/form-controls";
import { votePoll } from "../actions";

/** The voting form: one choice (radio) or several (checkboxes). */
export function PollBallot({
  slug,
  announcementId,
  multiple,
  options,
  voted,
}: {
  slug: string;
  announcementId: string;
  multiple: boolean;
  options: { id: string; label: string; mine: boolean }[];
  voted: boolean;
}) {
  const [state, action] = useActionState(votePoll, null);
  return (
    <form action={action} className="grid gap-5">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="announcementId" value={announcementId} />
      <fieldset className="grid gap-3">
        <legend className="sr-only">{multiple ? "Elige una o varias opciones" : "Elige una opción"}</legend>
        {options.map((o) => (
          <label key={o.id} className="flex cursor-pointer items-center gap-4 border border-border px-4 py-3 has-[:checked]:border-foreground has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-foreground">
            <input type={multiple ? "checkbox" : "radio"} name="options" value={o.id} defaultChecked={o.mine} className="size-5 accent-foreground" />
            <span className="text-lg">{o.label}</span>
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton pendingLabel="Guardando…">{voted ? "Cambiar mi voto" : "Votar"}</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
