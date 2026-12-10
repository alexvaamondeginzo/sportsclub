import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { HowItWorks, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { can, requireTenant, type TenantContext } from "@/core/tenant/context";
import { formatDate } from "@/lib/dates";
import { certificateValidUntil, expiryOf, type DocumentKind } from "@/modules/documents/catalog";
import { DocumentList, type DocumentRow } from "@/modules/documents/components/document-list";
import { DocumentUpload } from "@/modules/documents/components/document-upload";
import { HelpForm, ProtectionSettingsForm } from "@/modules/protection/components/protection-forms";
import { REQUEST_STATUS_LABELS, type RequestStatus } from "@/modules/protection/schemas";

export const metadata: Metadata = { title: "Protección y ayuda" };

export default function ProtectionPage(props: PageProps<"/club/[club]/proteccion">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Protection params={props.params} />
    </Suspense>
  );
}

async function Protection({ params }: { params: PageProps<"/club/[club]/proteccion">["params"] }) {
  const { club } = await params;
  const ctx = await requireTenant(club);
  const supabase = await createClient();
  const me = await getSessionUser();
  const today = new Date().toISOString().slice(0, 10);
  const day = (d: string | null) => (d ? formatDate(`${d}T12:00:00Z`, ctx.timezone) : null);
  const admin = can(ctx, "club.manage");

  const [{ data: contact }, { data: settings }, { data: protocols }, { data: mine }, { data: myMembers }] = await Promise.all([
    supabase.rpc("protection_contact", { p_club: ctx.clubId }),
    supabase.from("clubs").select("protection_delegate, protection_email, protection_phone, certificate_months").eq("id", ctx.clubId).maybeSingle(),
    supabase.from("club_documents").select("id, kind, title, issued_on, expires_on").eq("club_id", ctx.clubId).eq("owner", "club").order("created_at", { ascending: false }),
    supabase.from("protection_requests").select("id, status, created_at").eq("club_id", ctx.clubId).eq("created_by", me?.id ?? "").order("created_at", { ascending: false }).limit(10),
    supabase.from("club_members").select("id, role, status").eq("club_id", ctx.clubId).eq("user_id", me?.id ?? "").in("role", ["admin", "coach"]).eq("status", "active"),
  ]);
  const c = contact?.[0];
  const months = settings?.certificate_months ?? 12;
  const myMember = myMembers?.[0];

  // Whoever handles requests sees the inbox (RLS returns only what they may read).
  const { data: inbox } = await supabase
    .from("protection_requests")
    .select("id, status, created_at, created_by")
    .eq("club_id", ctx.clubId)
    .neq("created_by", me?.id ?? "")
    .order("created_at", { ascending: false })
    .limit(50);

  const protocolRows: DocumentRow[] = (protocols ?? []).map((d) => ({
    id: d.id,
    kind: d.kind as DocumentKind,
    title: d.title,
    issued: day(d.issued_on),
    expires: day(d.expires_on),
    expiry: expiryOf(d.expires_on, today),
    canDelete: admin,
  }));

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-20">
      <PageHeader
        title="Protección y ayuda"
      />

      <section aria-labelledby="t-quien" className="grid gap-8">
        <SectionTitle id="t-quien">Quién te ayuda</SectionTitle>
        <dl className="grid max-w-3xl gap-6 sm:grid-cols-3">
          <div>
            <dt className="text-sm text-muted-foreground">Delegado de protección</dt>
            <dd className="mt-1 text-lg">{c?.has_delegate ? (c.delegate_name ?? "Designado") : "El club aún no lo ha designado"}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Correo</dt>
            <dd className="mt-1 text-lg break-words">{c?.email ? <a href={`mailto:${c.email}`} className="underline underline-offset-4">{c.email}</a> : "—"}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Teléfono</dt>
            <dd className="mt-1 text-lg">{c?.phone ? <a href={`tel:${c.phone.replace(/\s+/g, "")}`} className="underline underline-offset-4">{c.phone}</a> : "—"}</dd>
          </div>
        </dl>
        <p className="max-w-3xl text-muted-foreground">
          Si es una emergencia, llama al <a href="tel:112" className="font-semibold text-foreground underline underline-offset-4">112</a>. Para hablar con
          alguien de forma anónima y gratuita, niños, niñas y adolescentes tienen el teléfono de la Fundación ANAR:{" "}
          <a href="tel:900202010" className="font-semibold text-foreground underline underline-offset-4">900 20 20 10</a>.
        </p>
      </section>

      <section aria-labelledby="t-pedir" className="grid gap-8">
        <SectionTitle id="t-pedir">Pedir ayuda</SectionTitle>
        <HelpForm slug={ctx.slug} />
        {(mine ?? []).length > 0 ? (
          <div className="grid gap-3">
            <h3 className="text-2xl">Lo que has enviado</h3>
            <ul className="max-w-3xl border-t border-border">
              {(mine ?? []).map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-4">
                  <span>Enviada el {formatDate(r.created_at, ctx.timezone)}</span>
                  <Badge variant="outline">{REQUEST_STATUS_LABELS[r.status as RequestStatus]}</Badge>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      {(inbox ?? []).length > 0 ? (
        <section aria-labelledby="t-bandeja" className="grid gap-8">
          <SectionTitle id="t-bandeja">Peticiones recibidas</SectionTitle>
          <p className="-mt-4 max-w-2xl text-sm text-muted-foreground">Solo las ves tú, como responsable de protección. Son confidenciales.</p>
          <ul className="max-w-3xl border-t border-border">
            {(inbox ?? []).map((r) => (
              <li key={r.id} className="border-b border-border">
                <Link href={`/club/${ctx.slug}/proteccion/${r.id}`} className="flex flex-wrap items-center justify-between gap-3 py-4 hover:underline">
                  <span>Recibida el {formatDate(r.created_at, ctx.timezone)}</span>
                  <Badge variant={r.status === "open" ? "destructive" : "outline"}>{REQUEST_STATUS_LABELS[r.status as RequestStatus]}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="t-protocolo" className="grid gap-8">
        <SectionTitle id="t-protocolo">Protocolo del club</SectionTitle>
        <DocumentList
          slug={ctx.slug}
          rows={protocolRows}
          empty={admin ? "Sube aquí el protocolo de protección del club para que todos los miembros puedan leerlo." : "El club todavía no ha subido su protocolo."}
        />
        {admin ? <DocumentUpload slug={ctx.slug} clubId={ctx.clubId} owner="club" label="Subir protocolo" /> : null}
      </section>

      {myMember ? <MyCertificate ctx={ctx} memberId={myMember.id} months={months} /> : null}

      {admin ? <Compliance ctx={ctx} months={months} settings={settings} /> : null}
      <HowItWorks title="Quién lo atiende">
        <p>Si algo te preocupa en el club (a ti o a un menor), puedes contarlo aquí. Lo atiende el delegado o delegada de protección, como pide la ley de protección de la infancia (LOPIVI).</p>
      </HowItWorks>
    </div>
  );
}

/** A coach's or admin's own background check and training. */
async function MyCertificate({ ctx, memberId, months }: { ctx: TenantContext; memberId: string; months: number }) {
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);
  const { data: docs } = await supabase
    .from("club_documents")
    .select("id, kind, title, issued_on, expires_on")
    .eq("member_id", memberId)
    .order("issued_on", { ascending: false, nullsFirst: false });
  const rows: DocumentRow[] = (docs ?? []).map((d) => {
    const until = d.kind === "background_check" && d.issued_on ? certificateValidUntil(d.issued_on, months) : d.expires_on;
    return {
      id: d.id,
      kind: d.kind as DocumentKind,
      title: d.title,
      issued: d.issued_on ? formatDate(`${d.issued_on}T12:00:00Z`, ctx.timezone) : null,
      expires: until ? formatDate(`${until}T12:00:00Z`, ctx.timezone) : null,
      expiry: expiryOf(until, today),
      canDelete: true,
    };
  });
  return (
    <section aria-labelledby="t-cert" className="grid gap-8">
      <SectionTitle id="t-cert">Tu certificado</SectionTitle>
      <p className="-mt-4 max-w-3xl text-muted-foreground">
        Quien trabaja con menores tiene que tener el certificado negativo del Registro Central de Delincuentes Sexuales. Se pide gratis en la
        sede electrónica del Ministerio de Justicia. El club lo pide cada {months} meses. Solo lo ve la directiva.
      </p>
      <DocumentList slug={ctx.slug} rows={rows} empty="Todavía no has subido tu certificado." />
      <DocumentUpload slug={ctx.slug} clubId={ctx.clubId} owner="member" memberId={memberId} defaultKind="background_check" label="Subir certificado o formación" />
    </section>
  );
}

/** For the board: delegate, contact, and who has a valid background check. */
async function Compliance({
  ctx,
  months,
  settings,
}: {
  ctx: TenantContext;
  months: number;
  settings: { protection_delegate: string | null; protection_email: string | null; protection_phone: string | null } | null;
}) {
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);
  const [{ data: members }, { data: docs }] = await Promise.all([
    supabase.rpc("club_member_list", { p_club: ctx.clubId }),
    supabase.from("club_documents").select("member_id, kind, issued_on").eq("club_id", ctx.clubId).eq("owner", "member"),
  ]);
  const staff = (members ?? []).filter((m) => (m.role === "admin" || m.role === "coach") && m.status === "active");
  const byMember = new Map<string, { cert: string | null; training: boolean }>();
  for (const d of docs ?? []) {
    if (!d.member_id) continue;
    const cur = byMember.get(d.member_id) ?? { cert: null, training: false };
    if (d.kind === "background_check" && d.issued_on && (!cur.cert || d.issued_on > cur.cert)) cur.cert = d.issued_on;
    if (d.kind === "protection_training") cur.training = true;
    byMember.set(d.member_id, cur);
  }
  // One row per person (someone can be admin and coach): their documents may hang from either membership.
  const people = new Map<string, { memberId: string; name: string; roles: string[]; members: string[] }>();
  for (const m of staff) {
    const p = people.get(m.user_id) ?? { memberId: m.member_id, name: m.full_name || m.email, roles: [], members: [] };
    p.roles.push(m.role === "admin" ? "Directiva" : "Entrenador");
    p.members.push(m.member_id);
    people.set(m.user_id, p);
  }
  const rows = [...people.values()].map((p) => {
    const docsOf = p.members.map((id) => byMember.get(id)).filter((x): x is { cert: string | null; training: boolean } => !!x);
    const cert = docsOf.map((x) => x.cert).filter((x): x is string => !!x).sort().pop() ?? null;
    const training = docsOf.some((x) => x.training);
    const until = cert ? certificateValidUntil(cert, months) : null;
    return { ...p, until, state: until ? expiryOf(until, today) : ("missing" as const), training };
  });
  const valid = rows.filter((r) => r.state === "ok" || r.state === "soon").length;
  const delegateOptions = staff.map((m) => ({ id: m.member_id, label: `${m.full_name || m.email} (${m.role === "admin" ? "directiva" : "entrenador"})` }));

  return (
    <>
      <section aria-labelledby="t-cumple" className="grid gap-8">
        <SectionTitle id="t-cumple">Cumplimiento del club</SectionTitle>
        <dl className="grid grid-cols-2 gap-y-8 lg:grid-cols-3">
          <div className="pr-4">
            <dd className="figure text-[clamp(2.5rem,5vw,4rem)]">{settings?.protection_delegate ? "Sí" : "No"}</dd>
            <dt className="mt-2 text-muted-foreground">Delegado designado</dt>
          </div>
          <div className="border-l border-border pl-6">
            <dd className="figure text-[clamp(2.5rem,5vw,4rem)]">
              {valid}/{rows.length}
            </dd>
            <dt className="mt-2 text-muted-foreground">Certificados en vigor</dt>
          </div>
          <div className="border-l border-border pl-6">
            <dd className="figure text-[clamp(2.5rem,5vw,4rem)]">{rows.filter((r) => r.training).length}</dd>
            <dt className="mt-2 text-muted-foreground">Con formación en protección</dt>
          </div>
        </dl>
        {rows.length > 0 ? (
          <div className="max-w-4xl overflow-x-auto">
            <table className="w-full text-left">
              <thead className="text-sm text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="py-3 pr-4 font-normal">Persona</th>
                  <th className="py-3 pr-4 font-normal">Certificado negativo</th>
                  <th className="py-3 font-normal">Formación</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.memberId} className="border-b border-border">
                    <td className="py-4 pr-4">
                      <span className="block">{r.name}</span>
                      <span className="text-sm text-muted-foreground">{r.roles.join(", ")}</span>
                    </td>
                    <td className="py-4 pr-4">
                      {r.state === "missing" ? (
                        <Badge variant="destructive">Falta</Badge>
                      ) : r.state === "expired" ? (
                        <Badge variant="destructive">Caducado</Badge>
                      ) : (
                        <span>
                          Válido hasta {formatDate(`${r.until}T12:00:00Z`, ctx.timezone)}
                          {r.state === "soon" ? <Badge variant="outline" className="ml-2">Renovar pronto</Badge> : null}
                        </span>
                      )}
                    </td>
                    <td className="py-4">{r.training ? "Sí" : <span className="text-muted-foreground">No consta</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        <p className="max-w-3xl text-sm text-muted-foreground">
          Cada entrenador sube su certificado desde esta misma página («Tu certificado»). La directiva lo ve aquí y en su ficha de Equipo.
        </p>
      </section>

      <section aria-labelledby="t-ajustes-prot" className="grid gap-8">
        <SectionTitle id="t-ajustes-prot">Delegado y contacto</SectionTitle>
        <ProtectionSettingsForm
          slug={ctx.slug}
          delegate={settings?.protection_delegate ?? ""}
          email={settings?.protection_email ?? ""}
          phone={settings?.protection_phone ?? ""}
          months={months}
          staff={delegateOptions}
        />
      </section>
    </>
  );
}
