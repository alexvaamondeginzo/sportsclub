import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink, SectionTitle } from "@/components/layout/page-header";
import { SubmitButton } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS, isRole } from "@/core/auth/roles";
import { createClient } from "@/core/db/server";
import { cn } from "@/lib/utils";
import { deleteAnnouncement, setAnnouncementPinned } from "@/modules/announcements/actions";
import { requireComms, whenLabel } from "@/modules/announcements/access";
import { MarkRead } from "@/modules/announcements/components/mark-read";

export const metadata: Metadata = { title: "Aviso" };

export default function AnnouncementPage(props: PageProps<"/c/[club]/announcements/[announcementId]">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Announcement params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Announcement({
  params,
  searchParams,
}: {
  params: PageProps<"/c/[club]/announcements/[announcementId]">["params"];
  searchParams: PageProps<"/c/[club]/announcements/[announcementId]">["searchParams"];
}) {
  const { club, announcementId } = await params;
  const sp = await searchParams;
  if (!z.uuid().safeParse(announcementId).success) notFound();
  const { ctx, canAll } = await requireComms(club);
  const supabase = await createClient();
  const [{ data: feed }, { data: targets }] = await Promise.all([
    supabase.rpc("my_announcements", { p_club: ctx.clubId, p_limit: 200 }),
    supabase.from("announcement_targets").select("kind, role_key, group_id, player_id").eq("announcement_id", announcementId),
  ]);
  type Shown = { id: string; title: string; body: string; published_at: string; pinned: boolean; author_name: string; read_at: string | null; mine: boolean };
  let a: Shown | null = (feed ?? []).find((x) => x.id === announcementId) ?? null;
  if (!a) {
    // Older than the feed window: read it directly (RLS still decides).
    const { data } = await supabase.from("announcements").select("id, title, body, published_at, pinned").eq("id", announcementId).eq("club_id", ctx.clubId).maybeSingle();
    if (!data) notFound();
    a = { ...data, author_name: "El club", read_at: null, mine: false };
  }
  const manage = a.mine || canAll;
  const [{ data: readers }, { data: groups }, { data: players }] = manage
    ? await Promise.all([
        supabase.rpc("announcement_readers", { p_announcement: a.id }),
        supabase.from("groups").select("id, name").eq("club_id", ctx.clubId),
        supabase.rpc("club_player_list", { p_club: ctx.clubId }),
      ])
    : [{ data: null }, { data: null }, { data: null }];
  const gName = new Map((groups ?? []).map((g) => [g.id, g.name]));
  const pName = new Map((players ?? []).map((p) => [p.id, `${p.first_name} ${p.last_name}`]));
  const audience = (targets ?? []).map((t) =>
    t.kind === "club"
      ? "Todo el club"
      : t.kind === "role"
        ? t.role_key && isRole(t.role_key)
          ? ROLE_LABELS[t.role_key]
          : "Un rol"
        : t.kind === "group"
          ? (gName.get(t.group_id ?? "") ?? "Un grupo")
          : (pName.get(t.player_id ?? "") ?? "Un jugador"),
  );
  const read = (readers ?? []).filter((r) => r.read_at).length;
  const hidden = { slug: ctx.slug, announcementId: a.id };

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      {!a.mine && !a.read_at ? <MarkRead slug={ctx.slug} announcementId={a.id} /> : null}
      <BackLink href={`/c/${ctx.slug}/announcements`}>Avisos</BackLink>
      {sp.enviado === "1" ? (
        <p role="status" className="panel p-5 text-lg">
          Aviso enviado.
        </p>
      ) : null}

      <article className="grid max-w-3xl gap-6">
        <p className="text-sm text-muted-foreground">
          {a.mine ? "Tú" : a.author_name} · {whenLabel(a.published_at, ctx.timezone)}
          {a.pinned ? " · fijado" : ""}
        </p>
        <h1 className="text-[clamp(2.75rem,6vw,5rem)] leading-[0.95] break-words">{a.title}</h1>
        <div className="text-lg leading-relaxed whitespace-pre-line text-white/90">{a.body}</div>
        {manage && audience.length > 0 ? <p className="text-sm text-muted-foreground">Para: {audience.join(" · ")}</p> : null}
      </article>

      {manage ? (
        <section aria-labelledby="t-read" className="grid gap-6">
          <SectionTitle id="t-read" action={<span className="figure text-3xl">{read}/{(readers ?? []).length}</span>}>
            Quién lo ha leído
          </SectionTitle>
          {(readers ?? []).length === 0 ? (
            <p className="text-muted-foreground">Nadie lo recibe todavía (por ejemplo, el grupo no tiene familias con cuenta).</p>
          ) : (
            <ul className="grid border-t border-white/15 sm:grid-cols-2 sm:gap-x-10">
              {(readers ?? []).map((r) => (
                <li key={r.user_id} className="flex items-center justify-between gap-4 border-b border-white/15 py-3">
                  <span className="min-w-0 truncate">{r.full_name || r.email}</span>
                  <span className={cn("shrink-0 text-sm", r.read_at ? "text-white" : "text-white/60")}>
                    {r.read_at ? `Leído · ${whenLabel(r.read_at, ctx.timezone)}` : "Sin leer"}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-3">
            {canAll ? (
              <form action={setAnnouncementPinned}>
                <input type="hidden" name="slug" value={hidden.slug} />
                <input type="hidden" name="announcementId" value={hidden.announcementId} />
                <input type="hidden" name="pinned" value={a.pinned ? "false" : "true"} />
                <SubmitButton variant="outline">
                  {a.pinned ? "Dejar de fijar" : "Fijar arriba"}
                </SubmitButton>
              </form>
            ) : null}
            <form action={deleteAnnouncement}>
              <input type="hidden" name="slug" value={hidden.slug} />
              <input type="hidden" name="announcementId" value={hidden.announcementId} />
              <Button type="submit" variant="ghost">
                Borrar aviso
              </Button>
            </form>
          </div>
        </section>
      ) : null}
    </div>
  );
}
