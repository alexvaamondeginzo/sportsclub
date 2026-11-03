"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/forms/form-controls";
import { resetRolePermissions } from "../actions";

export function ResetRoleButton({ slug, role, roleLabel }: { slug: string; role: string; roleLabel: string }) {
  const [state, action] = useActionState(resetRolePermissions, null);
  return (
    <form action={action} className="grid gap-2">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="role" value={role} />
      <SubmitButton variant="ghost" size="sm" pendingLabel="Restableciendo…">
        Restablecer {roleLabel.toLowerCase()}
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
