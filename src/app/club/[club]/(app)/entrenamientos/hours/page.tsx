import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS, isRole } from "@/core/auth/roles";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { can, requireTenant } from "@/core/tenant/context";
import { deleteHours } from "@/modules/training/actions";
import { HoursEdit, HoursForm } from "@/modules/training/components/hours-forms";
import { dayLabel, localDate, minutesLabel } from "@/modules/training/time";

export const metadata: Metadata = { title: "Horas del equipo técnico" };

export default function HoursPage(props: PageProps<"/club/[club]/entrenamientos/hours">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Hours params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function shiftMonth(ym: string, n: number) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

async function Hours({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/entrenamientos/hours">["params"];
  searchParams: PageProps<"/club/[club]/entrenamientos/hours">["searchParams"];
}) {
  const { club } = await params;
  const sp = await searchParams;
  const ctx = await requireTenant(club);
  const manager = can(ctx, "coaches.manage");
  const coach = ctx.roles.includes("coach") || ctx.roles.includes("assistant");
  if (!ctx.modules.has("coaches") || (!manager && !coach)) notFound();

  const today = localDate(new Date(), ctx.timezone);
  const month = typeof sp.mes === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.mes) ? sp.mes : today.slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const base = `/club/${ctx.slug}/entrenamientos/hours`;

  const supabase = await createClient();
  const me = await getSessionUser();
  const [{ data: rows }, { data: staff }, { data: mine }] = await Promise.all([
    supabase
      .from("coach_hours")
      .select("id, member_id, worked_on, minutes, notes, session_id")
      .eq("club_id", ctx.clubId)
      .gte("worked_on", `${month}-01`)
      .lt("worked_on", `${shiftMonth(month, 1)}-01`)
      .order("worked_on"),
    supabase.rpc("club_staff", { p_club: ctx.clubId }),
    supabase.from("club_members").select("id").eq("club_id", ctx.clubId).eq("user_id", me?.id ?? ""),
  ]);
  const myIds = new Set((mine ?? []).map((r) => r.id));
  const people = new Map<string, { name: string; role: string }>();
  for (const s of staff ?? []) {
    if (s.role !== "coach" && s.role !== "assistant" && !myIds.has(s.member_id)) continue;
    const prev = people.get(s.member_id);
    const role = isRole(s.role) ? ROLE_LABELS[s.role] : s.role;
    people.set(s.member_id, { name: s.full_name || "Miembro del equipo", role: prev ? `${prev.role} · ${role}` : role });
  }

  const byMember = new Map<string, NonNullable<typeof rows>>();
  for (const r of rows ?? []) byMember.set(r.member_id, [...(byMember.get(r.member_id) ?? []), r]);
  const members = [...byMember.keys()].sort((a, b) => (people.get(a)?.name ?? "").localeCompare(people.get(b)?.name ?? "", "es"));
  const total = (rows ?? []).reduce((n, r) => n + r.minutes, 0);

  const formPeople = manager
    ? [...people.entries()].map(([memberId, p]) => ({ memberId, label: `${p.name} · ${p.role}` })).sort((a, b) => a.label.localeCompare(b.label, "es"))
    : [...myIds].map((memberId) => ({ memberId, label: people.get(memberId)?.name ?? "Yo" }));
  const defaultMember = [...myIds].find((id) => people.has(id)) ?? formPeople[0]?.memberId ?? "";

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-16">
      <div className="grid gap-10">
        <BackLink href={`/club/${ctx.slug}/entrenamientos`}>Entrenamientos</BackLink>
        <PageHeader
          title={manager ? "Horas del equipo técnico" : "Mis horas"}
          description="Se apuntan solas al pasar lista. Añade aquí lo que no sea un entrenamiento."
        />
      </div>

      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex items-center gap-2">
          <Link href={`${base}?mes=${shiftMonth(month, -1)}`} className="flex size-12 items-center justify-center rounded-full border border-input hover:bg-foreground hover:text-background" aria-label="Mes anterior">
            <ArrowLeft className="size-5" aria-hidden strokeWidth={1.5} />
          </Link>
          <h2 className="px-3 text-[clamp(2rem,4vw,3rem)]">
            {MONTHS[m - 1]} {y}
          </h2>
          <Link href={`${base}?mes=${shiftMonth(month, 1)}`} className="flex size-12 items-center justify-center rounded-full border border-input hover:bg-foreground hover:text-background" aria-label="Mes siguiente">
            <ArrowRight className="size-5" aria-hidden strokeWidth={1.5} />
          </Link>
        </div>
        <p className="text-right">
          <span className="figure text-5xl">{minutesLabel(total)}</span>
          <span className="block text-sm text-muted-foreground">en total</span>
        </p>
      </div>

      {members.length === 0 ? (
        <p className="panel p-8 text-lg text-muted-foreground">No hay horas este mes.</p>
      ) : (
        members.map((id) => {
          const list = byMember.get(id) ?? [];
          const p = people.get(id);
          return (
            <section key={id} aria-labelledby={`h-${id}`} className="grid gap-6">
              <SectionTitle id={`h-${id}`} action={<span className="figure text-3xl">{minutesLabel(list.reduce((n, r) => n + r.minutes, 0))}</span>}>
                {p?.name ?? "Miembro del equipo"}
              </SectionTitle>
              <ul className="border-t border-border">
                {list.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-border py-4">
                    <span className="display w-44 text-xl capitalize">{dayLabel(r.worked_on)}</span>
                    <span className="min-w-0 flex-1 text-muted-foreground">
                      {r.session_id ? (
                        <Link href={`/club/${ctx.slug}/entrenamientos/${r.session_id}`} className="hover:text-foreground hover:underline">
                          Entrenamiento
                        </Link>
                      ) : (
                        r.notes || "Otras horas"
                      )}
                    </span>
                    {manager ? (
                      <>
                        <HoursEdit slug={ctx.slug} hoursId={r.id} minutes={r.minutes} />
                        <form action={deleteHours}>
                          <input type="hidden" name="slug" value={ctx.slug} />
                          <input type="hidden" name="hoursId" value={r.id} />
                          <Button type="submit" variant="ghost" size="sm" aria-label={`Borrar las horas del ${dayLabel(r.worked_on)}`}>
                            Borrar
                          </Button>
                        </form>
                      </>
                    ) : (
                      <span className="figure text-2xl">{minutesLabel(r.minutes)}</span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}

      {formPeople.length > 0 && defaultMember ? (
        <section aria-labelledby="t-add" className="grid gap-6">
          <SectionTitle id="t-add">Añadir horas</SectionTitle>
          <div className="panel p-6 sm:p-8">
            <HoursForm slug={ctx.slug} people={formPeople} defaultMember={defaultMember} today={today} />
          </div>
        </section>
      ) : null}
    </div>
  );
}
