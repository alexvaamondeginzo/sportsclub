"use client";

import { useActionState, useRef, useState } from "react";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import { fail, type ActionResult } from "@/core/errors/result";
import { DOCUMENT_MAX_BYTES, DOCUMENT_TYPES, DOCUMENTS_BUCKET, documentPath } from "@/modules/documents/catalog";
import { deleteExpense, saveExpense } from "../actions";
import { EXPENSE_CATEGORIES, EXPENSE_CATEGORY_LABELS, EXPENSE_METHOD_LABELS, EXPENSE_METHODS } from "../expenses";

/** A new expense, optionally with its invoice (PDF or photo). */
export function ExpenseForm({ slug, clubId, today, lines }: { slug: string; clubId: string; today: string; lines: string[] }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState(async (prev: ActionResult | null, fd: FormData): Promise<ActionResult> => {
    if (file) {
      const ext = DOCUMENT_TYPES[file.type as keyof typeof DOCUMENT_TYPES];
      if (!ext) return fail("La factura tiene que ser un PDF o una foto (PNG, JPG o WebP).");
      if (file.size > DOCUMENT_MAX_BYTES) return fail("La factura pesa más de 10 MB.");
      const path = documentPath(clubId, crypto.randomUUID(), ext);
      const supabase = (await import("@/core/db/browser")).createClient();
      const { error } = await supabase.storage.from(DOCUMENTS_BUCKET).upload(path, file, { contentType: file.type, upsert: false });
      if (error) return fail("No se ha podido subir la factura. Vuelve a intentarlo.");
      fd.set("invoicePath", path);
    }
    const result = await saveExpense(prev, fd);
    if (result.ok) {
      form.current?.reset();
      setFile(null);
      setOpen(false);
    }
    return result;
  }, null);

  if (!open) {
    return (
      <div className="grid gap-3">
        {state?.ok ? <FormMessage state={state} /> : null}
        <div>
          <Button type="button" onClick={() => setOpen(true)}>
            Apuntar gasto
          </Button>
        </div>
      </div>
    );
  }
  return (
    <form ref={form} action={action} className="panel grid max-w-4xl gap-6 p-6 sm:p-8" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="slug" value={slug} />
      <div className="grid gap-6 sm:grid-cols-3">
        <TextField name="spentOn" label="Fecha" type="date" defaultValue={today} required state={state} />
        <TextField name="amount" label="Importe (€)" inputMode="decimal" placeholder="120,50" required state={state} />
        <SelectField name="category" label="Categoría" options={EXPENSE_CATEGORIES.map((c) => ({ value: c, label: EXPENSE_CATEGORY_LABELS[c] }))} state={state} />
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <TextField name="concept" label="Concepto" required placeholder="Balones de la temporada" state={state} />
        <TextField name="supplier" label="Proveedor" optional state={state} />
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <SelectField name="method" label="Forma de pago" options={EXPENSE_METHODS.map((m) => ({ value: m, label: EXPENSE_METHOD_LABELS[m] }))} state={state} />
        <div className="grid gap-2">
          <TextField
            name="subsidyLine"
            label="Subvención a la que se imputa"
            optional
            list="subsidy-lines"
            placeholder="Cabildo · base 2026/27"
            hint="Para sacar después la justificación de esa subvención."
            state={state}
          />
          <datalist id="subsidy-lines">
            {lines.map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
        </div>
      </div>
      <div className="grid gap-2">
        <label htmlFor="expense-invoice" className="text-sm font-medium">
          Factura <span className="font-normal text-muted-foreground">(opcional)</span>
        </label>
        <input
          id="expense-invoice"
          type="file"
          accept={Object.keys(DOCUMENT_TYPES).join(",")}
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="block w-full text-sm file:mr-4 file:rounded-full file:border-0 file:bg-foreground file:px-4 file:py-2 file:text-background"
        />
        <p className="text-sm text-muted-foreground">PDF o foto, hasta 10 MB. Las subvenciones piden la factura de cada gasto.</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <SubmitButton pendingLabel="Guardando…">Apuntar gasto</SubmitButton>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

export function DeleteExpense({ slug, expenseId }: { slug: string; expenseId: string }) {
  const [state, action] = useActionState(deleteExpense, null);
  return (
    <form action={action} className="inline">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="expenseId" value={expenseId} />
      <SubmitButton variant="ghost" size="sm" pendingLabel="Borrando…">
        Borrar
      </SubmitButton>
      {state && !state.ok ? <span className="ml-2 text-sm text-destructive">{state.error}</span> : null}
    </form>
  );
}
