import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink, SectionTitle } from "@/components/layout/page-header";
import { ConfirmButton } from "@/components/forms/confirm-button";
import { SubmitButton } from "@/components/forms/form-controls";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS, isRole } from "@/core/auth/roles";
import { createClient } from "@/core/db/server";
import { cn } from "@/lib/utils";
import { closePoll, deleteAnnouncement, setAnnouncementPinned } from "@/modules/announcements/actions";
import { requireComms, whenLabel } from "@/modules/announcements/access";
import { MarkRead } from "@/modules/announcements/components/mark-read";
import { PollBallot } from "@/modules/announcements/components/poll-ballot";

export const metadata: Metadata = { title: "Aviso" };

export default function AnnouncementPage(props: PageProps<"/club/[club]/avisos/[announcementId]">) {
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
  params: PageProps<"/club/[club]/avisos/[announcementId]">["params"];
  searchParams: PageProps<"/club/[club]/avisos/[announcementId]">["searchParams"];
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
  const { data: poll } = await supabase.from("announcement_polls").select("question, multiple, anonymous, closes_at").eq("announcement_id", a.id).maybeSingle();
  const { data: results } = poll ? await supabase.rpc("poll_results", { p_announcement: a.id }) : { data: null };
  const { data: voters } = poll && !poll.anonymous && results?.[0]?.can_manage ? await supabase.rpc("poll_voters", { p_announcement: a.id }) : { data: null };
  const hidden = { slug: ctx.slug, announcementId: a.id };

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      {!a.mine && !a.read_at ? <MarkRead slug={ctx.slug} announcementId={a.id} /> : null}
      <BackLink href={`/club/${ctx.slug}/avisos`}>Avisos</BackLink>
      {sp.enviado === "1" ? (
        <p role="status" className="panel p-5 text-lg">
          Aviso enviado.
        </p>
      ) : null}

      <article className="grid max-w-3xl gap-6">
        <p className="text-sm text-muted-foreground">
          {a.mine ? "Tú" : a.author_name}, {whenLabel(a.published_at, ctx.timezone)}
          {a.pinned ? ", fijado" : ""}
        </p>
        <h1 className="text-[clamp(2.75rem,6vw,5rem)] leading-[0.95] break-words">{a.title}</h1>
        <div className="text-lg leading-relaxed whitespace-pre-line text-foreground/85">{a.body}</div>
        {manage && audience.length > 0 ? <p className="text-sm text-muted-foreground">Para: {audience.join(", ")}</p> : null}
      </article>

      {poll && results && results.length > 0 ? (
        <PollSection
          slug={ctx.slug}
          announcementId={a.id}
          timezone={ctx.timezone}
          poll={poll}
          results={results}
          voters={voters ?? []}
        />
      ) : null}

      {manage ? (
        <section aria-labelledby="t-read" className="grid gap-6">
          <SectionTitle id="t-read" action={<span className="figure text-3xl">{read}/{(readers ?? []).length}</span>}>
            Quién lo ha leído
          </SectionTitle>
          {(readers ?? []).length === 0 ? (
            <p className="text-muted-foreground">Nadie lo recibe todavía (por ejemplo, el grupo no tiene familias con cuenta).</p>
          ) : (
            <ul className="grid border-t border-border sm:grid-cols-2 sm:gap-x-10">
              {(readers ?? []).map((r) => (
                <li key={r.user_id} className="flex items-center justify-between gap-4 border-b border-border py-3">
                  <span className="min-w-0 truncate">{r.full_name || r.email}</span>
                  <span className={cn("shrink-0 text-sm", r.read_at ? "text-foreground" : "text-muted-foreground")}>
                    {r.read_at ? `Leído, ${whenLabel(r.read_at, ctx.timezone)}` : "Sin leer"}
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
              <ConfirmButton variant="ghost" question="Se borra para todos los que lo recibieron.">
                Borrar aviso
              </ConfirmButton>
            </form>
          </div>
        </section>
      ) : null}
    </div>
  );
}

type PollResult = {
  option_id: string;
  position: number;
  label: string;
  votes: number | null;
  mine: boolean;
  voters: number | null;
  audience: number | null;
  closed: boolean;
  can_see: boolean;
  can_manage: boolean;
};

function PollSection({
  slug,
  announcementId,
  timezone,
  poll,
  results,
  voters,
}: {
  slug: string;
  announcementId: string;
  timezone: string;
  poll: { question: string; multiple: boolean; anonymous: boolean; closes_at: string | null };
  results: PollResult[];
  voters: { option_id: string; full_name: string }[];
}) {
  const head = results[0];
  const voted = results.some((r) => r.mine);
  const total = head.voters ?? 0;
  const byOption = new Map<string, string[]>();
  for (const v of voters) byOption.set(v.option_id, [...(byOption.get(v.option_id) ?? []), v.full_name]);
  const status = head.closed
    ? "Cerrada"
    : poll.closes_at
      ? `Abierta hasta el ${new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", timeZone: timezone }).format(new Date(poll.closes_at))}`
      : "Abierta";
  return (
    <section aria-labelledby="t-poll" className="grid max-w-3xl gap-6">
      <SectionTitle
        id="t-poll"
        action={head.can_see ? <span className="figure text-3xl">{total}{head.audience !== null ? `/${head.audience}` : ""}</span> : undefined}
      >
        Encuesta
      </SectionTitle>
      <div className="grid gap-2">
        <p className="display text-3xl">{poll.question}</p>
        <p className="text-sm text-muted-foreground">
          {status}, {poll.multiple ? "puedes elegir varias" : "elige una"}, {poll.anonymous ? "anónima" : "con nombres"}
          {head.can_see ? `, ${total} ${total === 1 ? "persona ha votado" : "personas han votado"}` : ""}
        </p>
      </div>

      {!head.closed ? (
        <PollBallot slug={slug} announcementId={announcementId} multiple={poll.multiple} options={results.map((r) => ({ id: r.option_id, label: r.label, mine: r.mine }))} voted={voted} />
      ) : null}

      {head.can_see ? (
        <ul className="grid gap-4" aria-label="Resultados">
          {results.map((r) => {
            const votes = r.votes ?? 0;
            const pct = total > 0 ? Math.round((votes / total) * 100) : 0;
            return (
              <li key={r.option_id} className="grid gap-1.5">
                <div className="flex items-baseline justify-between gap-4">
                  <span className={cn("text-lg", r.mine && "font-semibold")}>
                    {r.label}
                    {r.mine ? <span className="ml-2 text-sm text-muted-foreground">(tu voto)</span> : null}
                  </span>
                  <span className="figure text-xl">
                    {votes} <span className="text-sm text-muted-foreground"> {pct} %</span>
                  </span>
                </div>
                <div className="h-2 bg-muted" aria-hidden>
                  <div className="h-2 bg-foreground" style={{ width: `${pct}%` }} />
                </div>
                {byOption.get(r.option_id)?.length ? <p className="text-sm text-muted-foreground">{byOption.get(r.option_id)?.join(", ")}</p> : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Verás los resultados después de votar.</p>
      )}

      {head.can_manage && !head.closed ? (
        <form action={closePoll}>
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="announcementId" value={announcementId} />
          <SubmitButton variant="outline" size="sm">
            Cerrar la encuesta
          </SubmitButton>
        </form>
      ) : null}
    </section>
  );
}
