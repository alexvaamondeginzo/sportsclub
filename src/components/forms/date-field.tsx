"use client";

import { useId, useRef, useState } from "react";
import { CalendarDays } from "lucide-react";
import { Label } from "@/components/ui/label";
import type { ActionResult } from "@/core/errors/result";
import { cn } from "@/lib/utils";
import { FieldLabel, useKeptValue } from "./form-controls";

/** "2026-11-05" → "05/11/2026"; anything else stays as it is. */
export function isoToDisplay(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

/** "5/11/2026", "05/11/2026" or "2026-11-05" → "2026-11-05"; null when it is not a real date. */
export function parseDate(text: string): string | null {
  const t = text.trim();
  let y: number, mo: number, d: number;
  const es = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (es) [d, mo, y] = [Number(es[1]), Number(es[2]), Number(es[3])];
  else if (iso) [y, mo, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  else return null;
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  return `${String(y).padStart(4, "0")}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** While typing digits only, slashes appear by themselves: "05112026" → "05/11/2026". */
export function formatTyping(raw: string): string {
  // ISO pasted or typed, or a day/month written with one digit ("5/1/2014"): keep it as written.
  if (raw.includes("-")) return raw.replace(/[^\d-]/g, "").slice(0, 10);
  const parts = raw.split("/");
  if (parts.slice(0, -1).some((p) => p.replace(/\D/g, "").length === 1)) return raw.replace(/[^\d/]/g, "").slice(0, 10);
  const d = raw.replace(/\D/g, "").slice(0, 8);
  return d.length <= 2 ? d : d.length <= 4 ? `${d.slice(0, 2)}/${d.slice(2)}` : `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

type Props = {
  name: string;
  label: string;
  hint?: React.ReactNode;
  state?: ActionResult<unknown> | null;
  id?: string;
  className?: string;
  defaultValue?: string | number | readonly string[];
  value?: string | number | readonly string[];
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  required?: boolean;
  disabled?: boolean;
  min?: string;
  max?: string;
  optional?: boolean;
};

/**
 * A date always written dd/mm/aaaa, whatever the browser's language (the
 * native date input follows the browser, often mm/dd/yyyy). Type the
 * digits and the slashes appear by themselves, or open the calendar with
 * the button. The form receives yyyy-mm-dd in a hidden field, as before.
 */
export function DateField({ name, label, hint, state, id, className, defaultValue, value, onChange, required, disabled, min, max, optional }: Props) {
  const controlled = value !== undefined;
  const [kept, setKept] = useKeptValue(defaultValue, state);
  const iso = controlled ? String(value ?? "") : kept;
  const [text, setText] = useState(isoToDisplay(iso));
  const [lastIso, setLastIso] = useState(iso);
  // The value changed from outside (a reset after saving, the parent): show it.
  if (iso !== lastIso) {
    setLastIso(iso);
    if ((parseDate(text) ?? text) !== iso) setText(isoToDisplay(iso));
  }
  const picker = useRef<HTMLInputElement>(null);
  const autoId = useId();
  const inputId = id ?? autoId;
  const errors = state && !state.ok ? state.fieldErrors?.[name] : undefined;
  const describedBy = [`${inputId}-format`, hint ? `${inputId}-hint` : null, errors ? `${inputId}-error` : null].filter(Boolean).join(" ");

  const commit = (nextText: string) => {
    setText(nextText);
    // A real date goes as yyyy-mm-dd; anything else as typed, so the server explains what is wrong.
    const next = parseDate(nextText) ?? nextText;
    setLastIso(next);
    if (!controlled) setKept(next);
    onChange?.({ target: { value: next, name } } as unknown as React.ChangeEvent<HTMLInputElement>);
  };

  return (
    <div className={cn("grid content-start gap-1", className)}>
      <Label htmlFor={inputId}>
        <FieldLabel label={label} optional={optional} />
      </Label>
      <div className="relative">
        <input
          id={inputId}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          data-date=""
          placeholder="dd/mm/aaaa"
          value={text}
          onChange={(e) => commit(formatTyping(e.target.value))}
          onBlur={() => {
            const p = parseDate(text);
            if (p) setText(isoToDisplay(p));
          }}
          required={required}
          disabled={disabled}
          aria-invalid={errors ? true : undefined}
          aria-describedby={describedBy}
          className="field h-12 w-full bg-transparent pr-10 text-base tabular-nums"
        />
        <button
          type="button"
          onClick={() => {
            const el = picker.current;
            if (!el) return;
            try {
              el.showPicker();
            } catch {
              el.focus();
            }
          }}
          disabled={disabled}
          className="absolute top-1/2 right-0 flex size-10 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
          aria-label="Abrir calendario"
        >
          <CalendarDays className="size-5" aria-hidden />
        </button>
        {/* The browser's calendar, opened by the button; not a field of its own. */}
        <input
          ref={picker}
          type="date"
          tabIndex={-1}
          aria-hidden
          value={parseDate(text) ?? ""}
          min={min}
          max={max}
          onChange={(e) => commit(isoToDisplay(e.target.value))}
          className="pointer-events-none absolute right-0 bottom-0 size-px opacity-0"
        />
      </div>
      <input type="hidden" name={name} value={parseDate(text) ?? text} />
      <p id={`${inputId}-format`} className="sr-only">
        Formato día, mes y año: dd/mm/aaaa
      </p>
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
