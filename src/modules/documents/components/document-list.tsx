"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/forms/form-controls";
import { Badge } from "@/components/ui/badge";
import { removeDocument } from "../actions";
import { DOCUMENT_KIND_LABELS, type DocumentKind, type Expiry } from "../catalog";

export type DocumentRow = {
  id: string;
  kind: DocumentKind;
  title: string;
  issued: string | null; // formatted
  expires: string | null; // formatted
  expiry: Expiry;
  canDelete: boolean;
};

const EXPIRY_LABEL: Record<Expiry, string | null> = { expired: "Caducado", soon: "Caduca pronto", ok: null, none: null };

/** A list of documents: open (a short-lived private link), dates, state and delete. */
export function DocumentList({ slug, rows, empty }: { slug: string; rows: DocumentRow[]; empty: string }) {
  if (rows.length === 0) return <p className="text-muted-foreground">{empty}</p>;
  return (
    <ul className="max-w-4xl border-t border-border">
      {rows.map((d) => (
        <DocumentItem key={d.id} slug={slug} d={d} />
      ))}
    </ul>
  );
}

function DocumentItem({ slug, d }: { slug: string; d: DocumentRow }) {
  const [state, action] = useActionState(removeDocument, null);
  const label = EXPIRY_LABEL[d.expiry];
  return (
    <li className="grid gap-2 border-b border-border py-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <a href={`/club/${slug}/documentos/${d.id}`} target="_blank" rel="noopener" className="display text-2xl hover:underline">
            {d.title}
          </a>
          <p className="mt-1 text-sm text-muted-foreground">
            {DOCUMENT_KIND_LABELS[d.kind]}
            {d.issued ? ` · del ${d.issued}` : ""}
            {d.expires ? ` · caduca el ${d.expires}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {label ? <Badge variant={d.expiry === "expired" ? "destructive" : "outline"}>{label}</Badge> : null}
          {d.canDelete ? (
            <form action={action}>
              <input type="hidden" name="slug" value={slug} />
              <input type="hidden" name="documentId" value={d.id} />
              <SubmitButton variant="ghost" size="sm" pendingLabel="Borrando…">
                Borrar
              </SubmitButton>
            </form>
          ) : null}
        </div>
      </div>
      {state && !state.ok ? <FormMessage state={state} /> : null}
    </li>
  );
}
