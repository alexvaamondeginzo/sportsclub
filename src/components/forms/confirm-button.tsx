"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "./form-controls";

/**
 * The submit button of a form that cannot be undone (delete, cancel): the
 * first press asks, the second does it. The same in every part of the app.
 * Goes inside the <form> whose action it confirms.
 */
export function ConfirmButton({
  children,
  question = "No se puede deshacer.",
  confirmLabel,
  pendingLabel,
  variant = "outline",
  size = "sm",
}: {
  children: React.ReactNode;
  /** What happens if they go ahead. */
  question?: string;
  /** Label of the button that does it; by default «Sí, » plus the button's own label. */
  confirmLabel?: string;
  pendingLabel?: string;
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
}) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <Button type="button" variant={variant} size={size} onClick={() => setAsking(true)}>
        {children}
      </Button>
    );
  }
  const label = confirmLabel ?? (typeof children === "string" ? `Sí, ${children.charAt(0).toLowerCase()}${children.slice(1)}` : "Sí, seguir");
  return (
    <div role="group" aria-label="Confirmar" className="flex flex-wrap items-center gap-3">
      <span className="text-sm text-muted-foreground">{question}</span>
      <SubmitButton variant="destructive" size={size} pendingLabel={pendingLabel} autoFocus>
        {label}
      </SubmitButton>
      <Button type="button" variant="ghost" size={size} onClick={() => setAsking(false)}>
        Cancelar
      </Button>
    </div>
  );
}
