import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Table } from "@/components/report/report-ui";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { formatDate } from "@/lib/dates";
import { deleteFacility, deleteSlot, deleteSpace } from "@/modules/institutions/actions";
import { requireInstitution } from "@/modules/institutions/access";
import { WEEKDAYS, WEEKDAY_LABELS, WEEKDAY_SHORT, hhmm } from "@/modules/institutions/catalog";
import { ActionButton, FacilityForm, SlotForm, SpaceForm } from "@/modules/institutions/components/forms";
import { activeOn, hoursLabel, occupancy } from "@/modules/institutions/occupancy";
import { CANARY_TZ } from "@/modules/institutions/time";
import { localDate } from "@/modules/training/time";

export const metadata: Metadata = { title: "Instalación" };

export default function FacilityPage(props: PageProps<"/institucion/[slug]/instalaciones/[facilityId]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Facility params={props.params} />
    </Suspense>
  );
}

async function Facility({ params }: { params: PageProps<"/institucion/[slug]/instalaciones/[facilityId]">["params"] }) {
  const { slug, facilityId } = await params;
  const ctx = await requireInstitution(slug);
  if (!/^[0-9a-f-]{36}$/.test(facilityId)) notFound();
  const supabase = await createClient();
  const today = localDate(new Date(), CANARY_TZ);
  const { data: f } = await supabase
    .from("facilities")
    .select("id, name, address, municipality, opens_at, closes_at")
    .eq("id", facilityId)
    .eq("institution_id", ctx.id)
    .maybeSingle();
  if (!f) notFound();
  const [{ data: spaces }, { data: clubs }] = await Promise.all([
    supabase.from("facility_spaces").select("id, name").eq("facility_id", f.id).order("sort").order("name"),
    supabase.rpc("institution_clubs", { p_institution: ctx.id }),
  ]);
  const spaceIds = (spaces ?? []).map((s) => s.id);
  const { data: slots } = spaceIds.length
    ? await supabase
        .from("facility_slots")
        .select("id, space_id, weekday, starts_at, ends_at, assigned_club, label, valid_from, valid_to, notes")
        .in("space_id", spaceIds)
        .order("weekday")
        .order("starts_at")
    : { data: [] };
  const clubName = new Map((clubs ?? []).map((c) => [c.club_id, c.name]));
  const who = (s: { assigned_club: string | null; label: string | null }) => (s.assigned_club ? (clubName.get(s.assigned_club) ?? "Club") : (s.label ?? "Otro uso"));
  const now = activeOn(slots ?? [], today);
  const occ = occupancy(f, spaceIds, now);
  const spaceName = new Map((spaces ?? []).map((s) => [s.id, s.name]));
  const day = (d: string) => formatDate(`${d}T12:00:00Z`, CANARY_TZ);
  const b = `/institucion/${ctx.slug}/instalaciones`;

  return (
    <>
      <div className="grid gap-6">
        <BackLink href={b}>Instalaciones</BackLink>
        <PageHeader
          title={f.name}
          description={[f.address, f.municipality, `Abierta de ${hhmm(f.opens_at)} a ${hhmm(f.closes_at)}`].filter(Boolean).join(" · ")}
        />
      </div>

      <section aria-labelledby="t-occ" className="grid gap-6">
        <SectionTitle id="t-occ">Ocupación esta semana</SectionTitle>
        <p className="figure text-6xl">{occ.percent} %</p>
        <p className="text-muted-foreground">
          {hoursLabel(occ.usedHours)} asignadas de {hoursLabel(occ.openHours)} disponibles a la semana (todos los espacios, todos los días).
        </p>
        {occ.byUser.length > 0 ? (
          <Table
            head={["Para", "Horas a la semana"]}
            numeric={[1]}
            rows={occ.byUser.map((u) => [u.key.startsWith("·") ? u.key.slice(1) : (clubName.get(u.key) ?? "Club"), hoursLabel(u.hours)])}
          />
        ) : null}
      </section>

      <section aria-labelledby="t-week" className="grid gap-6">
        <SectionTitle id="t-week">Semana tipo</SectionTitle>
        {spaceIds.length === 0 ? (
          <p className="text-muted-foreground">Añade primero los espacios (pistas, campos, calles…).</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] table-fixed text-left">
              <thead className="text-sm text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="w-24 py-3 pr-4 font-normal">Día</th>
                  {(spaces ?? []).map((s) => (
                    <th key={s.id} className="py-3 pr-4 font-normal">
                      {s.name} · {occ.bySpace.find((x) => x.spaceId === s.id)?.percent ?? 0} %
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {WEEKDAYS.map((d) => (
                  <tr key={d} className="border-b border-border align-top">
                    <th scope="row" className="py-3 pr-4 font-normal">
                      <span aria-hidden>{WEEKDAY_SHORT[d]}</span>
                      <span className="sr-only">{WEEKDAY_LABELS[d]}</span>
                    </th>
                    {(spaces ?? []).map((s) => {
                      const here = now.filter((x) => x.space_id === s.id && x.weekday === d);
                      return (
                        <td key={s.id} className="py-3 pr-4">
                          <ul className="grid gap-1">
                            {here.map((x) => (
                              <li key={x.id} className="rounded-md bg-secondary px-2 py-1 text-sm">
                                <span className="tabular-nums">
                                  {hhmm(x.starts_at)}–{hhmm(x.ends_at)}
                                </span>{" "}
                                {who(x)}
                              </li>
                            ))}
                          </ul>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {spaceIds.length > 0 ? (
        <section aria-labelledby="t-slot" className="grid gap-6">
          <SectionTitle id="t-slot">Asignar una franja</SectionTitle>
          {(clubs ?? []).length === 0 ? (
            <p className="max-w-2xl text-muted-foreground">
              Para dar horarios a un club, primero tiene que vincularse con {ctx.name} desde su app. Mientras, podéis reservar franjas para otros usos.
            </p>
          ) : null}
          <SlotForm
            slug={ctx.slug}
            facilityId={f.id}
            spaces={(spaces ?? []).map((s) => ({ id: s.id, name: s.name }))}
            clubs={(clubs ?? []).map((c) => ({ id: c.club_id, name: c.name }))}
            today={today}
            opensAt={hhmm(f.opens_at)}
            closesAt={hhmm(f.closes_at)}
          />
        </section>
      ) : null}

      {(slots ?? []).length > 0 ? (
        <section aria-labelledby="t-slots" className="grid gap-6">
          <SectionTitle id="t-slots">Todas las franjas</SectionTitle>
          <ul className="max-w-5xl border-t border-border">
            {(slots ?? []).map((x) => (
              <li key={x.id} className="flex flex-wrap items-center justify-between gap-4 border-b border-border py-4">
                <div className="min-w-0">
                  <p>
                    <span className="display text-xl">{who(x)}</span> · {WEEKDAY_LABELS[x.weekday]} {hhmm(x.starts_at)}–{hhmm(x.ends_at)} ·{" "}
                    {spaceName.get(x.space_id)}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Desde el {day(x.valid_from)}
                    {x.valid_to ? ` hasta el ${day(x.valid_to)}` : ", sin fecha de fin"}
                    {x.notes ? ` · ${x.notes}` : ""}
                  </p>
                </div>
                <ActionButton action={deleteSlot} fields={{ slug: ctx.slug, facilityId: f.id, slotId: x.id }} label="Quitar" confirm="La franja queda libre." />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="t-spaces" className="grid gap-6">
        <SectionTitle id="t-spaces">Espacios</SectionTitle>
        <ul className="flex max-w-4xl flex-wrap gap-3">
          {(spaces ?? []).map((s) => (
            <li key={s.id} className="panel flex items-center gap-3 px-4 py-2">
              <span>{s.name}</span>
              <ActionButton
                action={deleteSpace}
                fields={{ slug: ctx.slug, facilityId: f.id, spaceId: s.id }}
                label="Quitar"
                confirm="Se borran también sus franjas."
                variant="destructive"
              />
            </li>
          ))}
        </ul>
        <SpaceForm slug={ctx.slug} facilityId={f.id} />
      </section>

      <section aria-labelledby="t-edit" className="grid gap-6">
        <SectionTitle id="t-edit">Datos de la instalación</SectionTitle>
        <FacilityForm slug={ctx.slug} facility={f} />
        <ActionButton
          action={deleteFacility}
          fields={{ slug: ctx.slug, facilityId: f.id }}
          label="Eliminar instalación"
          confirm="Se borran sus espacios y todas sus franjas. Los clubes dejarán de verlas."
          variant="destructive"
        />
      </section>
    </>
  );
}
