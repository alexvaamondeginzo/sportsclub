import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { PendingButton } from "@/components/forms/form-controls";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { deleteRequest } from "@/modules/site/actions";
import { requireSite } from "@/modules/site/access";
import { RequestStatusForm } from "@/modules/site/components/admin-forms";
import { WebTabs } from "@/modules/site/components/web-tabs";
import { TRIAL_STATUS_LABELS } from "@/modules/site/schemas";

export const metadata: Metadata = { title: "Solicitudes de prueba" };

export default function RequestsPage(props: PageProps<"/club/[club]/gestion/web/solicitudes">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Requests params={props.params} />
    </Suspense>
  );
}

const dateFmt = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Atlantic/Canary" });
const OPEN = ["new", "contacted", "trial_scheduled", "waitlist"];

async function Requests({ params }: { params: PageProps<"/club/[club]/gestion/web/solicitudes">["params"] }) {
  const { club } = await params;
  const { ctx, supabase, site, newRequests } = await requireSite(club);
  const [{ data }, { data: groups }] = await Promise.all([
    supabase.from("trial_requests").select("*").eq("club_id", ctx.clubId).order("created_at", { ascending: false }).limit(300),
    supabase.from("groups").select("id, name").eq("club_id", ctx.clubId),
  ]);
  const groupName = new Map((groups ?? []).map((g) => [g.id, g.name]));
  const all = data ?? [];
  const open = all.filter((r) => OPEN.includes(r.status));
  const closed = all.filter((r) => !OPEN.includes(r.status));

  const card = (r: (typeof all)[number]) => (
    <li key={r.id} className="grid gap-5 rounded-2xl border border-border p-6">
      <div className="flex flex-wrap items-start gap-x-6 gap-y-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-2xl font-medium">
            {r.player_name}
            {r.birth_year ? <span className="text-muted-foreground"> · {r.birth_year}</span> : null}
          </h3>
          <p className="text-muted-foreground">
            {r.group_id ? (groupName.get(r.group_id) ?? "Grupo eliminado") : "Sin grupo elegido"} · {dateFmt.format(new Date(r.created_at))}
            {r.lang === "en" ? " · en inglés" : ""}
          </p>
        </div>
        <Badge variant={r.status === "new" ? "default" : "outline"}>{TRIAL_STATUS_LABELS[r.status]}</Badge>
      </div>
      <dl className="grid gap-x-8 gap-y-2 sm:grid-cols-3">
        {r.guardian_name ? (
          <div>
            <dt className="text-sm text-muted-foreground">Responsable</dt>
            <dd>{r.guardian_name}</dd>
          </div>
        ) : null}
        <div>
          <dt className="text-sm text-muted-foreground">Correo</dt>
          <dd>
            <a href={`mailto:${r.email}`} className="break-all underline underline-offset-4">
              {r.email}
            </a>
          </dd>
        </div>
        {r.phone ? (
          <div>
            <dt className="text-sm text-muted-foreground">Teléfono</dt>
            <dd>
              <a href={`tel:${r.phone.replace(/\s/g, "")}`} className="underline underline-offset-4">
                {r.phone}
              </a>
            </dd>
          </div>
        ) : null}
      </dl>
      {r.message ? <p className="whitespace-pre-line rounded-xl bg-muted/60 p-4">{r.message}</p> : null}
      <RequestStatusForm slug={ctx.slug} requestId={r.id} status={r.status} notes={r.notes} />
      <form action={deleteRequest}>
        <input type="hidden" name="slug" value={ctx.slug} />
        <input type="hidden" name="requestId" value={r.id} />
        <PendingButton type="submit" className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline" aria-label={`Borrar solicitud de ${r.player_name}`}>
          Borrar solicitud
        </PendingButton>
      </form>
    </li>
  );

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-12">
      <PageHeader
        title="Solicitudes"
        description="Familias que piden un entrenamiento de prueba desde la web. Si el grupo está completo, entran en lista de espera. Se borran solas un año después de cerrarlas."
      />
      <WebTabs slug={ctx.slug} current="requests" published={!!site?.published} newRequests={newRequests} />
      {all.length === 0 ? (
        <p className="text-lg text-muted-foreground">Todavía no ha llegado ninguna solicitud.</p>
      ) : (
        <>
          <section aria-labelledby="t-open" className="grid gap-6">
            <h2 id="t-open" className="text-[clamp(2rem,4vw,3rem)]">
              Abiertas ({open.length})
            </h2>
            {open.length ? <ul className="grid gap-6">{open.map(card)}</ul> : <p className="text-muted-foreground">Ninguna pendiente.</p>}
          </section>
          {closed.length ? (
            <details className="grid gap-6">
              <summary className="display cursor-pointer text-2xl">Cerradas ({closed.length})</summary>
              <ul className="mt-6 grid gap-6">{closed.map(card)}</ul>
            </details>
          ) : null}
        </>
      )}
    </div>
  );
}
