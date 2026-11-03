"use client";

import { useActionState, useId, useState } from "react";
import { TriangleAlert } from "lucide-react";
import { FormMessage, SubmitButton, TextField } from "@/components/forms/form-controls";
import { Label } from "@/components/ui/label";
import { isHexColor, readableForeground } from "@/core/branding/contrast";
import { updateBranding } from "../actions";

type Initial = {
  displayName: string;
  primaryColor: string;
  secondaryColor: string;
  contactEmail: string | null;
  contactPhone: string | null;
  website: string | null;
  address: string | null;
};

export function BrandingForm({ slug, initial }: { slug: string; initial: Initial }) {
  const [state, action] = useActionState(updateBranding, null);
  const [primary, setPrimary] = useState(initial.primaryColor);
  const [secondary, setSecondary] = useState(initial.secondaryColor);
  const [name, setName] = useState(initial.displayName);

  return (
    <form action={action} className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px]" noValidate>
      <div className="grid gap-5">
        <FormMessage state={state} />
        <input type="hidden" name="slug" value={slug} />
        <TextField
          name="displayName"
          label="Nombre comercial"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          state={state}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <ColorField name="primaryColor" label="Color principal" value={primary} onChange={setPrimary} />
          <ColorField name="secondaryColor" label="Color secundario" value={secondary} onChange={setSecondary} />
        </div>
        <fieldset className="grid gap-5 border-t pt-5">
          <legend className="pt-1 text-sm font-semibold">Contacto</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField name="contactEmail" label="Correo" type="email" defaultValue={initial.contactEmail ?? ""} state={state} />
            <TextField name="contactPhone" label="Teléfono" type="tel" defaultValue={initial.contactPhone ?? ""} state={state} />
          </div>
          <TextField
            name="website"
            label="Web"
            type="url"
            placeholder="https://"
            defaultValue={initial.website ?? ""}
            state={state}
          />
          <TextField name="address" label="Dirección" defaultValue={initial.address ?? ""} state={state} />
        </fieldset>
        <div>
          <SubmitButton pendingLabel="Guardando…">Guardar cambios</SubmitButton>
        </div>
      </div>
      <Preview name={name} primary={primary} secondary={secondary} />
    </form>
  );
}

function ColorField({
  name,
  label,
  value,
  onChange,
}: {
  name: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const id = useId();
  const valid = isHexColor(value);
  const fg = valid ? readableForeground(value) : null;
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label}: selector`}
          value={valid ? value : "#000000"}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-12 cursor-pointer rounded-md border border-input bg-card p-1"
        />
        <input
          id={id}
          name={name}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          spellCheck={false}
          className="h-9 w-full rounded-md border border-input bg-card px-3 font-mono text-sm uppercase shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          aria-invalid={valid ? undefined : true}
        />
      </div>
      {fg && !fg.meetsAA ? (
        <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-chart-3" aria-hidden />
          El texto sobre este color se lee con dificultad (contraste {fg.ratio.toFixed(1)}:1; lo recomendable es 4,5:1).
        </p>
      ) : null}
      {!valid ? <p className="text-sm text-destructive">Usa el formato #RRGGBB.</p> : null}
    </div>
  );
}

function Preview({ name, primary, secondary }: { name: string; primary: string; secondary: string }) {
  const p = isHexColor(primary) ? primary : "#0f6e5c";
  const s = isHexColor(secondary) ? secondary : "#142233";
  return (
    <div aria-label="Vista previa" className="h-fit overflow-hidden rounded-lg border bg-card">
      <div className="px-4 py-5" style={{ background: s, color: readableForeground(s).color }}>
        <p className="text-xs opacity-80">Vista previa</p>
        <p className="mt-1 truncate text-lg font-semibold">{name || "Nombre del club"}</p>
      </div>
      <div className="grid gap-3 p-4">
        <div className="h-0.5 w-12" style={{ background: p }} />
        <p className="text-sm text-muted-foreground">Así se verán los botones y los elementos activos.</p>
        <span
          className="inline-flex h-9 w-fit items-center rounded-md px-4 text-sm font-medium"
          style={{ background: p, color: readableForeground(p).color }}
        >
          Botón principal
        </span>
      </div>
    </div>
  );
}
