"use client";

import { useId, useState } from "react";
import { useFormStatus } from "react-dom";
import { CircleAlert, CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import type { ActionResult } from "@/core/errors/result";
import { cn } from "@/lib/utils";
import { DateField } from "./date-field";

type FieldProps = React.ComponentProps<typeof Input> & {
  name: string;
  label: string;
  hint?: React.ReactNode;
  state?: ActionResult<unknown> | null;
  /** Shows «(opcional)» next to the label: in long forms, the fields you may leave empty. */
  optional?: boolean;
};

/** The label text, with «(opcional)» when the field may stay empty. */
export function FieldLabel({ label, optional }: { label: string; optional?: boolean }) {
  return (
    <>
      {label}
      {optional ? <span className="font-normal text-muted-foreground"> (opcional)</span> : null}
    </>
  );
}

/**
 * React resets a form after its action runs, even when the action only
 * returned validation errors, which wipes what the person typed. Fields
 * that receive the form's `state` keep their value instead, and go back
 * to their default only after a successful save.
 */
export function useKeptValue(defaultValue: unknown, state: ActionResult<unknown> | null | undefined) {
  const initial = defaultValue === undefined || defaultValue === null ? "" : String(defaultValue);
  const [value, setValue] = useState(initial);
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state?.ok) setValue(initial);
  }
  return [value, setValue] as const;
}

/** Label + input + hint + the field's own errors, wired for screen readers. */
export function TextField(allProps: FieldProps) {
  // Dates always as dd/mm/aaaa, whatever the browser's language.
  if (allProps.type === "date") {
    const { name, label, hint, state, id, className, defaultValue, value, onChange, required, disabled, min, max, optional } = allProps;
    return (
      <DateField
        {...{ name, label, hint, state, id, className, onChange, required, disabled, optional }}
        defaultValue={defaultValue as string | undefined}
        value={value as string | undefined}
        min={min as string | undefined}
        max={max as string | undefined}
      />
    );
  }
  return <PlainTextField {...allProps} />;
}

function PlainTextField({ name, label, hint, state, className, id, defaultValue, onChange, optional, ...props }: FieldProps) {
  const keep = state !== undefined && props.value === undefined && props.type !== "file";
  const [kept, setKept] = useKeptValue(defaultValue, state);
  const valueProps = keep
    ? {
        value: kept,
        onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
          setKept(e.target.value);
          onChange?.(e);
        },
      }
    : { defaultValue, onChange };
  // Unique per instance: Next keeps visited pages mounted (hidden), so an
  // id derived from the field name could collide with another page's form.
  const autoId = useId();
  const inputId = id ?? autoId;
  const errors = state && !state.ok ? state.fieldErrors?.[name] : undefined;
  const describedBy = [hint ? `${inputId}-hint` : null, errors ? `${inputId}-error` : null].filter(Boolean).join(" ");
  return (
    <div className={cn("grid content-start gap-1", className)}>
      <Label htmlFor={inputId}>
        <FieldLabel label={label} optional={optional} />
      </Label>
      <Input
        id={inputId}
        name={name}
        aria-invalid={errors ? true : undefined}
        aria-describedby={describedBy || undefined}
        {...valueProps}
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
  optional?: boolean;
};

/** Native select: works without JavaScript and posts with the form. */
export function SelectField({ name, label, options, state, className, id, defaultValue, onChange, optional, ...props }: SelectFieldProps) {
  const keep = state !== undefined && props.value === undefined;
  const [kept, setKept] = useKeptValue(defaultValue ?? options[0]?.value, state);
  const valueProps = keep
    ? {
        value: kept,
        onChange: (e: React.ChangeEvent<HTMLSelectElement>) => {
          setKept(e.target.value);
          onChange?.(e);
        },
      }
    : { defaultValue, onChange };
  const autoId = useId();
  const selectId = id ?? autoId;
  const errors = state && !state.ok ? state.fieldErrors?.[name] : undefined;
  return (
    <div className={cn("grid content-start gap-1", className)}>
      <Label htmlFor={selectId}>
        <FieldLabel label={label} optional={optional} />
      </Label>
      <select
        id={selectId}
        name={name}
        aria-invalid={errors ? true : undefined}
        className="field h-12 w-full cursor-pointer appearance-none bg-[image:var(--chevron)] bg-[length:18px] bg-[position:right_0_center] bg-no-repeat pr-8 pl-0 text-base text-foreground"
        {...valueProps}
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
  // Disabled while the form is saving: a second click during the update
  // would otherwise submit the old value (toggles that flip back).
  return (
    <Button type="submit" className={className} {...props} disabled={pending || props.disabled}>
      {pending ? <Spinner /> : null}
      {pending && pendingLabel ? pendingLabel : children}
    </Button>
  );
}

/** An unstyled submit button that is disabled while its form saves (for icon buttons). */
export function PendingButton(props: React.ComponentProps<"button">) {
  const { pending } = useFormStatus();
  return <button type="submit" {...props} disabled={pending || props.disabled} aria-busy={pending || undefined} />;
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
        "flex items-start gap-2 px-4 py-3 text-sm",
        state.ok ? "text-foreground shadow-[inset_2px_0_0_var(--foreground)]" : "text-destructive shadow-[inset_2px_0_0_var(--destructive)]",
      )}
    >
      {state.ok ? (
        <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
      ) : (
        <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      )}
      <p>{message}</p>
    </div>
  );
}
