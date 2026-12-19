"use client";

import { useActionState } from "react";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { SubmitButton } from "@/components/forms/form-controls";
import { answerSession } from "../actions";

/** "Attends unless they say no": shows the current answer and the button to change it. */
export function RsvpButton({
  slug,
  sessionId,
  playerId,
  attending,
  open,
  playerName,
}: {
  slug: string;
  sessionId: string;
  playerId: string;
  attending: boolean;
  open: boolean;
  playerName: string;
}) {
  const [state, action] = useActionState(answerSession, null);
  return (
    <div className="flex flex-wrap items-center justify-end gap-3">
      <span className={cn("inline-flex items-center gap-1.5 text-sm font-semibold", attending ? "text-foreground" : "text-destructive")}>
        {attending ? <Check aria-hidden className="size-4" strokeWidth={2.5} /> : <X aria-hidden className="size-4" strokeWidth={2.5} />}
        {attending ? "Va" : "No va"}
      </span>
      {open ? (
        <form action={action}>
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="sessionId" value={sessionId} />
          <input type="hidden" name="playerId" value={playerId} />
          <input type="hidden" name="attending" value={attending ? "false" : "true"} />
          <SubmitButton variant={attending ? "outline" : "default"} size="sm" pendingLabel="Guardando…" aria-label={attending ? `Avisar que no va: ${playerName}` : `Sí va: ${playerName}`}>
            {attending ? "Avisar que no va" : "Sí va"}
          </SubmitButton>
        </form>
      ) : (
        <span className="text-sm text-muted-foreground">Plazo cerrado</span>
      )}
      {state && !state.ok ? (
        <span role="alert" className="w-full text-right text-sm text-destructive">
          {state.error}
        </span>
      ) : null}
    </div>
  );
}
