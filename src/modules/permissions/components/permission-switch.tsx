"use client";

import { useActionState, useOptimistic, useTransition } from "react";
import { Check, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { togglePermission } from "../actions";

/** One cell of the matrix: an on/off switch that saves immediately. */
export function PermissionSwitch({
  slug,
  role,
  permission,
  enabled,
  isDefault,
  label,
}: {
  slug: string;
  role: string;
  permission: string;
  enabled: boolean;
  isDefault: boolean;
  label: string;
}) {
  const [state, action] = useActionState(togglePermission, null);
  const [optimistic, setOptimistic] = useOptimistic(enabled);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = !optimistic;
    const fd = new FormData();
    fd.set("slug", slug);
    fd.set("role", role);
    fd.set("permission", permission);
    fd.set("enabled", String(next));
    startTransition(() => {
      setOptimistic(next);
      action(fd);
    });
  }

  const failed = state && !state.ok;
  return (
    <span className="inline-flex flex-col items-center gap-1">
      <button
        type="button"
        role="switch"
        aria-checked={optimistic}
        aria-label={label}
        onClick={toggle}
        disabled={pending}
        className={cn(
          "relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60",
          optimistic ? "bg-foreground" : "bg-secondary",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "absolute top-0.5 left-0.5 size-5 rounded-full transition-transform",
            optimistic ? "bg-background" : "bg-white shadow",
            optimistic && "translate-x-5",
          )}
        />
      </button>
      {optimistic !== isDefault ? <span className="text-[10px] text-muted-foreground">Cambiado</span> : null}
      {failed ? (
        <span role="alert" className="max-w-32 text-center text-[11px] text-destructive">
          {state.error}
        </span>
      ) : null}
    </span>
  );
}

export function LockedCell({ on, label }: { on: boolean; label: string }) {
  return (
    <span className="inline-flex items-center justify-center text-muted-foreground" title="No se puede cambiar">
      {on ? <Check className="size-5 text-foreground" aria-hidden strokeWidth={1.75} /> : <Lock className="size-4" aria-hidden strokeWidth={1.5} />}
      <span className="sr-only">{`${label}: ${on ? "sí" : "no"}, no se puede cambiar`}</span>
    </span>
  );
}
