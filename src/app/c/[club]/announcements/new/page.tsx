import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { requireComms } from "@/modules/announcements/access";
import { ComposeForm } from "@/modules/announcements/components/compose-form";

export const metadata: Metadata = { title: "Nuevo aviso" };

export default function NewAnnouncementPage(props: PageProps<"/c/[club]/announcements/new">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <NewAnnouncement params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function NewAnnouncement({
  params,
  searchParams,
}: {
  params: PageProps<"/c/[club]/announcements/new">["params"];
  searchParams: PageProps<"/c/[club]/announcements/new">["searchParams"];
}) {
  const { club } = await params;
  const sp = await searchParams;
  const { ctx, canAll, canSend } = await requireComms(club);
  if (!canSend) notFound();
  const supabase = await createClient();
  const me = await getSessionUser();

  const [{ data: groups }, { data: players }, { data: mine }] = await Promise.all([
    supabase.from("groups").select("id, name").eq("club_id", ctx.clubId).eq("active", true).order("name"),
    supabase.rpc("club_player_list", { p_club: ctx.clubId }),
    supabase.from("club_members").select("id").eq("club_id", ctx.clubId).eq("user_id", me?.id ?? ""),
  ]);
  let allowedGroups = groups ?? [];
  let allowedPlayers = (players ?? []).filter((p) => p.status === "active");
  if (!canAll) {
    // Coaches: only the groups they coach, and those groups' players.
    const { data: coached } = await supabase
      .from("group_coaches")
      .select("group_id")
      .in("member_id", (mine ?? []).map((m) => m.id));
    const ids = new Set((coached ?? []).map((c) => c.group_id));
    allowedGroups = allowedGroups.filter((g) => ids.has(g.id));
    allowedPlayers = allowedPlayers.filter((p) => (p.group_ids ?? []).some((g) => ids.has(g)));
  }
  const pre = typeof sp.grupo === "string" && allowedGroups.some((g) => g.id === sp.grupo) ? sp.grupo : undefined;

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <div className="grid gap-10">
        <BackLink href={`/c/${ctx.slug}/announcements`}>Avisos</BackLink>
        <PageHeader
          title="Nuevo aviso"
          description={canAll ? "A todo el club, a un rol, a grupos o a jugadores concretos." : "A tus grupos o a jugadores de tus grupos."}
        />
      </div>
      <ComposeForm
        slug={ctx.slug}
        canAll={canAll}
        groups={allowedGroups}
        players={allowedPlayers.map((p) => ({ id: p.id, name: `${p.last_name}, ${p.first_name}` })).sort((a, b) => a.name.localeCompare(b.name, "es"))}
        preselectedGroup={pre}
      />
      <p className="max-w-3xl text-sm text-muted-foreground">
        Por ahora los avisos se ven dentro de la app, con un contador de no leídos en el menú. El envío por correo llegará cuando la plataforma tenga su
        dominio.
      </p>
    </div>
  );
}
