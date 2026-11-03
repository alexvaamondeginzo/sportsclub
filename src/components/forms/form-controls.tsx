"use client";

import { useId } from "react";
import { useFormStatus } from "react-dom";
import { CircleAlert, CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import type { ActionResult } from "@/core/errors/result";
import { cn } from "@/lib/utils";

type FieldProps = React.ComponentProps<typeof Input> & {
  name: string;
  label: string;
  hint?: React.ReactNode;
  state?: ActionResult<unknown> | null;
};

/** Label + input + hint + the field's own errors, wired for screen readers. */
export function TextField({ name, label, hint, state, className, id, ...props }: FieldProps) {
  // Unique per instance: Next keeps visited pages mounted (hidden), so an
  // id derived from the field name could collide with another page's form.
  const autoId = useId();
  const inputId = id ?? autoId;
  const errors = state && !state.ok ? state.fieldErrors?.[name] : undefined;
  const describedBy = [hint ? `${inputId}-hint` : null, errors ? `${inputId}-error` : null].filter(Boolean).join(" ");
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <Label htmlFor={inputId}>{label}</Label>
      <Input
        id={inputId}
        name={name}
        aria-invalid={errors ? true : undefined}
        aria-describedby={describedBy || undefined}
        {...props}
      />
      {hint && !errors ? (
        <p id={`${inputId}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {errors ? (
        <p id={`${inputId}-error`} className="text-sm text-destructive">
          {errors[0]}
        </p>
      ) : null}
    </div>
  );
}

type SelectFieldProps = React.ComponentProps<"select"> & {
  name: string;
  label: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  state?: ActionResult<unknown> | null;
};

/** Native select: works without JavaScript and posts with the form. */
export function SelectField({ name, label, options, state, className, id, ...props }: SelectFieldProps) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const errors = state && !state.ok ? state.fieldErrors?.[name] : undefined;
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <Label htmlFor={selectId}>{label}</Label>
      <select
        id={selectId}
        name={name}
        aria-invalid={errors ? true : undefined}
        className="field h-11 w-full cursor-pointer appearance-none rounded-lg bg-[image:var(--chevron)] bg-[length:16px] bg-[position:right_0.85rem_center] bg-no-repeat pr-10 pl-3.5 text-sm text-foreground"
        {...props}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {errors ? <p className="text-sm text-destructive">{errors[0]}</p> : null}
    </div>
  );
}

export function SubmitButton({
  children,
  pendingLabel,
  className,
  ...props
}: React.ComponentProps<typeof Button> & { pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending || props.disabled} className={className} {...props}>
      {pending ? <Spinner /> : null}
      {pending && pendingLabel ? pendingLabel : children}
    </Button>
  );
}

/** Form-level result: success message or the general error. Announced to screen readers. */
export function FormMessage({ state }: { state: ActionResult<unknown> | null }) {
  if (!state) return null;
  const message = state.ok ? state.message : state.error;
  if (!message) return null;
  return (
    <div
      role={state.ok ? "status" : "alert"}
      className={cn(
        "flex items-start gap-2 rounded-lg px-3.5 py-3 text-sm",
        state.ok ? "bg-brand/10 text-foreground shadow-[inset_3px_0_0_var(--brand-primary)]" : "bg-destructive/10 text-destructive shadow-[inset_3px_0_0_var(--destructive)]",
      )}
    >
      {state.ok ? (
        <CircleCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
      ) : (
        <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      )}
      <p>{message}</p>
    </div>
  );
}
