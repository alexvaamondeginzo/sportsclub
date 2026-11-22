import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS, isRole } from "@/core/auth/roles";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { can, requireTenant } from "@/core/tenant/context";
import { courtOptions, getCatalogs, getPlaces } from "@/modules/players/queries";
import { SessionForm } from "@/modules/training/components/session-forms";
import { localDate } from "@/modules/training/time";

export const metadata: Metadata = { title: "Sesión extra" };

export default function NewSessionPage(props: PageProps<"/club/[club]/entrenamientos/new">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <NewSession params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function NewSession({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/entrenamientos/new">["params"];
  searchParams: PageProps<"/club/[club]/entrenamientos/new">["searchParams"];
}) {
  const { club } = await params;
  const { grupo } = await searchParams;
  const ctx = await requireTenant(club);
  if (!ctx.modules.has("training") || !(can(ctx, "training.manage.all") || can(ctx, "training.manage.assigned"))) notFound();

  const me = await getSessionUser();
  const supabase = await createClient();
  const [catalogs, places, { data: staff }, { data: mine }, { data: coaching }] = await Promise.all([
    getCatalogs(ctx.clubId),
    getPlaces(ctx.clubId),
    supabase.rpc("club_staff", { p_club: ctx.clubId }),
    supabase.from("club_members").select("id").eq("club_id", ctx.clubId).eq("user_id", me?.id ?? ""),
    supabase.from("group_coaches").select("group_id, member_id").eq("club_id", ctx.clubId),
  ]);
  const myMembers = new Set((mine ?? []).map((m) => m.id));
  const myGroups = new Set((coaching ?? []).filter((c) => myMembers.has(c.member_id)).map((c) => c.group_id));
  const groups = catalogs.groups.filter((g) => g.active && (can(ctx, "training.manage.all") || myGroups.has(g.id)));
  if (groups.length === 0) notFound();

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <BackLink href={`/club/${ctx.slug}/entrenamientos`}>Entrenamientos</BackLink>
      <PageHeader title="Sesión extra" description="Un entrenamiento fuera del horario semanal: un refuerzo, un partido amistoso, una recuperación." />
      <SessionForm
        place={ctx.terms.place}
        group={ctx.terms.group}
        slug={ctx.slug}
        groups={groups.map((g) => ({ value: g.id, label: g.name }))}
        initial={{
          groupId: typeof grupo === "string" && groups.some((g) => g.id === grupo) ? grupo : groups[0].id,
          day: localDate(new Date(), ctx.timezone),
          startTime: "18:00",
          endTime: "19:30",
          courtId: "",
          coachId: "",
          notes: "",
        }}
        courts={courtOptions(places)}
        coaches={(staff ?? []).map((m) => ({ value: m.member_id, label: `${m.full_name} · ${isRole(m.role) ? ROLE_LABELS[m.role] : m.role}` }))}
        submitLabel="Crear sesión"
      />
    </div>
  );
}
