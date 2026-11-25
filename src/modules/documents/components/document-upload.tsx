"use client";

import { useActionState, useId, useRef, useState } from "react";
import { FileUp } from "lucide-react";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import { fail, type ActionResult } from "@/core/errors/result";
import { addDocument } from "../actions";
import {
  DOCUMENT_KIND_LABELS,
  DOCUMENT_MAX_BYTES,
  DOCUMENT_TYPES,
  DOCUMENTS_BUCKET,
  EXPIRING_KINDS,
  KINDS_BY_OWNER,
  documentPath,
  type DocumentKind,
  type DocumentOwner,
} from "../catalog";

/**
 * Uploads one file to the club's private folder, then saves the document.
 * Who may keep what is decided by the database; a refused upload is
 * removed again by the server action.
 */
export function DocumentUpload({
  slug,
  clubId,
  owner,
  playerId,
  memberId,
  kinds,
  defaultKind,
  label = "Subir documento",
}: {
  slug: string;
  clubId: string;
  owner: DocumentOwner;
  playerId?: string;
  memberId?: string;
  kinds?: readonly DocumentKind[];
  defaultKind?: DocumentKind;
  label?: string;
}) {
  const allowed = kinds ?? KINDS_BY_OWNER[owner];
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<DocumentKind>(defaultKind ?? allowed[0]);
  const [title, setTitle] = useState(DOCUMENT_KIND_LABELS[defaultKind ?? allowed[0]]);
  const [file, setFile] = useState<File | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const fileId = useId();

  const [state, action] = useActionState(async (prev: ActionResult | null, fd: FormData): Promise<ActionResult> => {
    if (!file) return fail("Elige el archivo.", { path: ["Elige el archivo."] });
    const ext = DOCUMENT_TYPES[file.type as keyof typeof DOCUMENT_TYPES];
    if (!ext) return fail("Sube un PDF o una imagen (PNG, JPG o WebP).");
    if (file.size > DOCUMENT_MAX_BYTES) return fail("El archivo pesa más de 10 MB.");
    const path = documentPath(clubId, crypto.randomUUID(), ext);
    const supabase = (await import("@/core/db/browser")).createClient();
    const { error } = await supabase.storage.from(DOCUMENTS_BUCKET).upload(path, file, { contentType: file.type, upsert: false });
    if (error) return fail("No se ha podido subir el archivo. Vuelve a intentarlo.");
    fd.set("path", path);
    const result = await addDocument(prev, fd);
    if (result.ok) {
      setFile(null);
      setOpen(false);
      form.current?.reset();
    }
    return result;
  }, null);

  if (!open) {
    return (
      <div className="grid gap-3">
        {state?.ok ? <FormMessage state={state} /> : null}
        <div>
          <Button type="button" variant="outline" onClick={() => setOpen(true)}>
            <FileUp className="size-4" aria-hidden />
            {label}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form ref={form} action={action} className="panel grid max-w-3xl gap-6 p-6 sm:p-8" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="owner" value={owner} />
      {playerId ? <input type="hidden" name="playerId" value={playerId} /> : null}
      {memberId ? <input type="hidden" name="memberId" value={memberId} /> : null}
      <div className="grid gap-6 sm:grid-cols-2">
        {allowed.length > 1 ? (
          <SelectField
            name="kind"
            label="Tipo"
            value={kind}
            onChange={(e) => {
              const k = e.target.value as DocumentKind;
              if (title === DOCUMENT_KIND_LABELS[kind]) setTitle(DOCUMENT_KIND_LABELS[k]);
              setKind(k);
            }}
            options={allowed.map((k) => ({ value: k, label: DOCUMENT_KIND_LABELS[k] }))}
            state={state}
          />
        ) : (
          <input type="hidden" name="kind" value={kind} />
        )}
        <TextField name="title" label="Nombre" value={title} onChange={(e) => setTitle(e.target.value)} required state={state} />
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <TextField name="issuedOn" label="Fecha del documento" type="date" optional state={state} />
        <TextField
          name="expiresOn"
          label="Caduca el"
          type="date"
          optional={!EXPIRING_KINDS.includes(kind)}
          hint={EXPIRING_KINDS.includes(kind) ? "Te avisaremos antes de que caduque." : undefined}
          state={state}
        />
      </div>
      <div className="grid gap-2">
        <label htmlFor={fileId} className="text-sm font-medium">
          Archivo
        </label>
        <input
          ref={fileInput}
          id={fileId}
          type="file"
          accept={Object.keys(DOCUMENT_TYPES).join(",")}
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="block w-full text-sm file:mr-4 file:rounded-full file:border-0 file:bg-foreground file:px-4 file:py-2 file:text-background"
        />
        <p className="text-sm text-muted-foreground">PDF o foto (PNG, JPG, WebP), hasta 10 MB. Solo lo ve quien debe verlo.</p>
        {state && !state.ok && state.fieldErrors?.path ? (
          <p role="alert" className="text-sm text-destructive">
            {state.fieldErrors.path[0]}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-3">
        <SubmitButton pendingLabel="Subiendo…">Guardar documento</SubmitButton>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
