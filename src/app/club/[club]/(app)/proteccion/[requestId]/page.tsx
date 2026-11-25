import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { requireTenant } from "@/core/tenant/context";
import { formatDateTime } from "@/lib/dates";
import { RequestNoteForm, RequestStatusForm } from "@/modules/protection/components/protection-forms";
import { REQUEST_STATUS_LABELS, type RequestStatus } from "@/modules/protection/schemas";

export const metadata: Metadata = { title: "Petición de ayuda", robots: { index: false } };

export default function RequestPage(props: PageProps<"/club/[club]/proteccion/[requestId]">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Request params={props.params} />
    </Suspense>
  );
}

/** A help request, for whoever handles them (RLS: the delegate, or the board without one). */
async function Request({ params }: { params: PageProps<"/club/[club]/proteccion/[requestId]">["params"] }) {
  const { club, requestId } = await params;
  const ctx = await requireTenant(club);
  if (!z.uuid().safeParse(requestId).success) notFound();
  const supabase = await createClient();
  const { data: r } = await supabase
    .from("protection_requests")
    .select("id, message, wants_contact, contact_phone, status, created_at, created_by")
    .eq("id", requestId)
    .eq("club_id", ctx.clubId)
    .maybeSingle();
  if (!r) notFound();
  // RLS lets the author read their own request too; they follow it from «Protección y ayuda».
  const me = await getSessionUser();
  if (r.created_by === me?.id) notFound();
  const [{ data: notes }, { data: authorRows }] = await Promise.all([
    supabase.from("protection_notes").select("id, body, created_at").eq("request_id", r.id).order("created_at"),
    supabase.rpc("protection_request_author", { p_request: r.id }),
  ]);
  const author = authorRows?.[0];

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-16">
      <BackLink href={`/club/${ctx.slug}/proteccion`}>Protección y ayuda</BackLink>
      <PageHeader title="Petición de ayuda" description={`Recibida el ${formatDateTime(r.created_at, ctx.timezone)} · ${REQUEST_STATUS_LABELS[r.status as RequestStatus]}`} />
      <section aria-labelledby="t-msg" className="grid gap-6">
        <SectionTitle id="t-msg">Mensaje</SectionTitle>
        <p className="max-w-3xl whitespace-pre-line text-lg">{r.message}</p>
        <dl className="grid max-w-3xl gap-6 sm:grid-cols-3">
          <div>
            <dt className="text-sm text-muted-foreground">Quién lo envía</dt>
            <dd className="mt-1">
              {author?.full_name || "Un miembro del club"}
              {author?.email ? <span className="block text-sm text-muted-foreground">{author.email}</span> : null}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Quiere que le contacten</dt>
            <dd className="mt-1">{r.wants_contact ? "Sí" : "No"}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Teléfono</dt>
            <dd className="mt-1">{r.contact_phone || author?.phone || "—"}</dd>
          </div>
        </dl>
      </section>
      <section aria-labelledby="t-estado" className="grid gap-6">
        <SectionTitle id="t-estado">Seguimiento</SectionTitle>
        <RequestStatusForm slug={ctx.slug} requestId={r.id} status={r.status as RequestStatus} />
        <RequestNoteForm slug={ctx.slug} requestId={r.id} />
        {(notes ?? []).length > 0 ? (
          <ul className="max-w-3xl border-t border-border">
            {(notes ?? []).map((n) => (
              <li key={n.id} className="grid gap-1 border-b border-border py-4">
                <p className="whitespace-pre-line">{n.body}</p>
                <p className="text-sm text-muted-foreground">{formatDateTime(n.created_at, ctx.timezone)}</p>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  );
}
