"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/forms/form-controls";
import { connectStripe } from "../actions";

export function ConnectStripeForm({ slug, label }: { slug: string; label: string }) {
  const [state, action] = useActionState(connectStripe, null);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="slug" value={slug} />
      <SubmitButton className="w-fit" pendingLabel="Abriendo Stripe…">
        {label}
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
