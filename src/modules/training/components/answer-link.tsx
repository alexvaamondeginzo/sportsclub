"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/forms/form-controls";
import { answerByLink } from "../actions";

/** The two answers of a "¿Vienes?" link. Nothing is saved until a button is pressed. */
export function AnswerLink({
  token,
  current,
  suggested,
  disabled,
}: {
  token: string;
  current: "yes" | "no" | null;
  suggested: "yes" | "no" | null;
  disabled: boolean;
}) {
  const [state, action] = useActionState(answerByLink, null);
  const saved = state?.ok ? state.data ?? current : current;
  const primary = suggested ?? "yes";
  const button = (answer: "yes" | "no") => (
    <form action={action}>
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="answer" value={answer} />
      <SubmitButton
        className="w-full"
        variant={answer === primary ? "default" : "outline"}
        disabled={disabled}
        aria-pressed={saved === answer}
        pendingLabel="Guardando…"
      >
        {answer === "yes" ? "Va" : "No va"}
        {saved === answer ? " ✓" : ""}
      </SubmitButton>
    </form>
  );
  return (
    <div className="grid gap-4">
      <FormMessage state={state} />
      <div className="grid grid-cols-2 gap-3">
        {button("yes")}
        {button("no")}
      </div>
    </div>
  );
}
