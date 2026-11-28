import type { Metadata } from "next";
import QRCode from "qrcode";
import { Suspense } from "react";
import { PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { CopyField } from "@/components/forms/copy-field";
import { createClient } from "@/core/db/server";
import { publicEnv } from "@/core/env";
import { requireClubPermission } from "@/core/tenant/context";
import { formatDate, formatDateTime } from "@/lib/dates";
import { ActionButton } from "@/modules/institutions/components/forms";
import { ageOn } from "@/modules/players/catalog";
import { deleteRegistration } from "@/modules/registration/actions";
import { RegistrationSettingsForm, RequestActions } from "@/modules/registration/components/admin-forms";

export const metadata: Metadata = { title: "Inscripciones" };

const REL: Record<string, string> = { mother: "madre", father: "padre", legal_guardian: "tutor/a", other: "familiar" };
const SEX: Record<string, string> = { female: "mujer", male: "hombre", other: "otro" };

export default function RegistrationsPage(props: PageProps<"/club/[club]/gestion/inscripciones">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Registrations params={props.params} />
    </Suspense>
  );
}

async function Registrations({ params }: { params: PageProps<"/club/[club]/gestion/inscripciones">["params"] }) {
  const { club } = await params;
  const ctx = await requireClubPermission(club, "players.write");
  const supabase = await createClient();
  const [{ data: requests }, { data: groups }, { data: settings }] = await Promise.all([
    supabase
      .from("registration_requests")
      .select("id, first_name, last_name, birth_date, sex, municipality, group_id, applicant, contact_name, contact_email, contact_phone, relationship, consent_image, consent_travel, message, lang, status, player_id, created_at, handled_at")
      .eq("club_id", ctx.clubId)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("groups").select("id, name").eq("club_id", ctx.clubId).eq("active", true).order("name"),
    supabase.from("clubs").select("registrations_open, registration_note").eq("id", ctx.clubId).maybeSingle(),
  ]);
  const site = publicEnv().NEXT_PUBLIC_SITE_URL;
  const link = new URL(`/inscripcion/${ctx.slug}`, site).toString();
  const qr = await QRCode.toString(link, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  const groupName = new Map((groups ?? []).map((g) => [g.id, g.name]));
  const pending = (requests ?? []).filter((r) => r.status === "new");
  const done = (requests ?? []).filter((r) => r.status !== "new");
  const canSettings = ctx.permissions.has("club.manage");

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-16">
      <PageHeader
        title="Inscripciones"
        description="Las familias rellenan el formulario desde un enlace o un QR (en español o inglés). Al aprobar, se crea la ficha con sus autorizaciones y la familia recibe su acceso."
      />

      <section aria-labelledby="t-new" className="grid gap-6">
        <SectionTitle id="t-new">{pending.length === 1 ? "1 solicitud nueva" : `${pending.length} solicitudes nuevas`}</SectionTitle>
        {pending.length === 0 ? <p className="text-muted-foreground">No hay solicitudes pendientes.</p> : null}
        <ul className="grid max-w-5xl gap-4">
          {pending.map((r) => (
            <li key={r.id} className="panel grid gap-5 p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <h3 className="display text-3xl break-words">
                    {r.first_name} {r.last_name}
                  </h3>
                  <p className="text-muted-foreground">
                    {[
                      `${ageOn(r.birth_date)} años (${formatDate(`${r.birth_date}T12:00:00Z`, ctx.timezone)})`,
                      r.sex ? SEX[r.sex] : null,
                      r.municipality,
                      r.group_id ? `quiere ${groupName.get(r.group_id) ?? "un grupo"}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {r.lang === "en" ? <Badge variant="outline">En inglés</Badge> : null}
                  <Badge variant="outline">Recibida el {formatDateTime(r.created_at, ctx.timezone)}</Badge>
                </div>
              </div>
              <dl className="grid gap-2 sm:grid-cols-2">
                <div>
                  <dt className="text-sm text-muted-foreground">{r.applicant === "self" ? "Se inscribe la propia persona" : `Inscribe su ${REL[r.relationship ?? "other"]}`}</dt>
                  <dd>
                    {r.contact_name} · {r.contact_email}
                    {r.contact_phone ? ` · ${r.contact_phone}` : ""}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">Autorizaciones</dt>
                  <dd>
                    {["Tratamiento de datos", r.consent_image ? "Imagen" : null, r.consent_travel ? "Viajes" : null].filter(Boolean).join(", ")}
                  </dd>
                </div>
                {r.message ? (
                  <div className="sm:col-span-2">
                    <dt className="text-sm text-muted-foreground">Mensaje</dt>
                    <dd className="whitespace-pre-line">{r.message}</dd>
                  </div>
                ) : null}
              </dl>
              <RequestActions slug={ctx.slug} requestId={r.id} groups={groups ?? []} groupId={r.group_id} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="t-link" className="grid gap-6">
        <SectionTitle id="t-link">Enlace y QR</SectionTitle>
        <div className="grid max-w-4xl gap-6 md:grid-cols-[1fr_auto] md:items-start">
          <div className="grid gap-4">
            <CopyField label="Enlace del formulario" value={link} />
            <p className="text-sm text-muted-foreground">
              Ponlo en la web, en redes o en un cartel con el QR. Hay versión en inglés: {link}?lang=en
            </p>
            {!settings?.registrations_open ? (
              <p className="panel p-4">La inscripción está cerrada: quien abra el enlace verá un aviso. Ábrela abajo.</p>
            ) : null}
          </div>
          <div role="img" aria-label="Código QR del formulario de inscripción" className="size-44 rounded-xl bg-white p-2 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: qr }} />
        </div>
        {canSettings ? (
          <RegistrationSettingsForm slug={ctx.slug} open={Boolean(settings?.registrations_open)} note={settings?.registration_note ?? ""} />
        ) : (
          <p className="text-muted-foreground">Solo la directiva abre o cierra la inscripción.</p>
        )}
      </section>

      {done.length > 0 ? (
        <section aria-labelledby="t-done" className="grid gap-6">
          <SectionTitle id="t-done">Resueltas</SectionTitle>
          <ul className="max-w-5xl border-t border-border">
            {done.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-4 border-b border-border py-4">
                <div>
                  <p className="display text-xl">
                    {r.first_name} {r.last_name}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {r.status === "approved" ? "Aprobada" : "Descartada"}
                    {r.handled_at ? ` el ${formatDate(r.handled_at, ctx.timezone)}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {r.player_id ? (
                    <a href={`/club/${ctx.slug}/gestion/jugadores/${r.player_id}`} className="display text-lg underline underline-offset-4">
                      Ver ficha
                    </a>
                  ) : null}
                  <ActionButton action={deleteRegistration} fields={{ slug: ctx.slug, requestId: r.id }} label="Borrar" confirm="Se borra la solicitud; la ficha, si se creó, se queda." />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
