"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/forms/form-controls";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { saveEvaluation } from "../actions";
import { SCORE_LABELS, type Criterion } from "../catalog";

export function EvaluationForm({
  slug,
  playerId,
  seasonId,
  term,
  criteria,
  initial,
}: {
  slug: string;
  playerId: string;
  seasonId: string;
  term: number;
  criteria: Criterion[];
  initial: { scores: Record<string, number>; comment: string | null; status: string } | null;
}) {
  const [state, action] = useActionState(saveEvaluation, null);
  const err = (k: string) => (state && !state.ok ? state.fieldErrors?.[k]?.[0] : undefined);
  return (
    <form action={action} className="grid max-w-4xl gap-8" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="playerId" value={playerId} />
      <input type="hidden" name="seasonId" value={seasonId} />
      <input type="hidden" name="term" value={term} />
      {criteria.map((c) => (
        <fieldset key={c.key} className="grid gap-3" aria-invalid={err(`score_${c.key}`) ? true : undefined}>
          <legend className="mb-2 text-lg font-medium">{c.label}</legend>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <label
                key={n}
                className={cn(
                  "flex min-w-24 cursor-pointer flex-col items-center gap-1 rounded-xl border border-border px-3 py-2 text-center has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                )}
              >
                <input type="radio" name={`score_${c.key}`} value={n} defaultChecked={initial?.scores[c.key] === n} className="sr-only" />
                <span className="figure text-2xl">{n}</span>
                <span className="text-xs">{SCORE_LABELS[n]}</span>
              </label>
            ))}
          </div>
          {err(`score_${c.key}`) ? <p className="text-sm text-destructive">{err(`score_${c.key}`)}</p> : null}
        </fieldset>
      ))}
      <div className="grid gap-1">
        <Label htmlFor="evaluation-comment">
          Comentario para la familia <span className="font-normal text-muted-foreground">(opcional)</span>
        </Label>
        <Textarea id="evaluation-comment" name="comment" defaultValue={initial?.comment ?? ""} maxLength={1000} rows={4} placeholder="Qué ha mejorado, en qué tiene que seguir trabajando…" />
      </div>
      <FormMessage state={state} />
      <div className="flex flex-wrap gap-3">
        <SubmitButton name="publish" value="draft" variant="outline" pendingLabel="Guardando…">
          Guardar borrador
        </SubmitButton>
        <SubmitButton name="publish" value="published" pendingLabel="Publicando…">
          {initial?.status === "published" ? "Guardar y mantener publicada" : "Publicar para la familia"}
        </SubmitButton>
      </div>
    </form>
  );
}
