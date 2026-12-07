import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AutoFilterForm } from "@/components/forms/auto-filter-form";
import { ComingSoon } from "@/components/layout/coming-soon";
import { PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { isPlatformAdmin, requireUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { requireTenant } from "@/core/tenant/context";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { BREAKDOWN_LABELS, POSITIONS, SCORING, SCORING_COMMON, fantasySport, positionLabel, suggestAlias } from "@/modules/fantasy/catalog";
import { FantasyProfileForm } from "@/modules/fantasy/components/profile-form";

export const metadata: Metadata = { title: "Fantasy" };

export default function FantasyPage(props: PageProps<"/club/[club]/fantasy">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Fantasy params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

type Breakdown = Record<string, number>;

async function Fantasy({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/fantasy">["params"];
  searchParams: PageProps<"/club/[club]/fantasy">["searchParams"];
}) {
  const { club } = await params;
  const sp = await searchParams;
  const ctx = await requireTenant(club);
  if (!ctx.modules.has("fantasy") || !fantasySport(ctx.sport)) notFound();
  const user = await requireUser();
  // Still in progress: only the platform admins get in.
  if (!(await isPlatformAdmin())) return <ComingSoon title="Fantasy" />;
  const supabase = await createClient();

  // My players: myself as a player, or the children I look after.
  const [{ data: own }, { data: links }, { data: leagues }] = await Promise.all([
    supabase.from("players").select("id, first_name, last_name, status, category_id").eq("club_id", ctx.clubId).eq("user_id", user.id),
    supabase.from("player_guardians").select("player_id").eq("club_id", ctx.clubId).eq("user_id", user.id),
    supabase.rpc("fantasy_my_leagues"),
  ]);
  const linkIds = (links ?? []).map((l) => l.player_id);
  const { data: guarded } = linkIds.length
    ? await supabase.from("players").select("id, first_name, last_name, status, category_id").in("id", linkIds)
    : { data: [] };
  const mine = [...(own ?? []), ...(guarded ?? [])].filter((p, i, all) => p.status !== "left" && all.findIndex((x) => x.id === p.id) === i);
  const ids = mine.map((p) => p.id);
  const [{ data: profiles }, { data: positions }, { data: categories }] = await Promise.all([
    ids.length ? supabase.from("fantasy_profiles").select("player_id, alias, dorsal").in("player_id", ids) : Promise.resolve({ data: [] }),
    ids.length
      ? supabase.from("fantasy_positions").select("player_id, position, valid_from").in("player_id", ids).order("valid_from", { ascending: false })
      : Promise.resolve({ data: [] }),
    supabase.from("categories").select("id, name").eq("club_id", ctx.clubId),
  ]);
  const catName = new Map((categories ?? []).map((c) => [c.id, c.name]));
  const profileOf = new Map((profiles ?? []).map((p) => [p.player_id, p]));
  const positionOf = new Map<string, string>();
  for (const p of positions ?? []) if (!positionOf.has(p.player_id)) positionOf.set(p.player_id, p.position);
  const games = await Promise.all(
    mine.filter((p) => profileOf.has(p.id)).map(async (p) => [p.id, (await supabase.rpc("fantasy_player_games", { p_player: p.id })).data ?? []] as const),
  );
  const gamesOf = new Map(games);

  // League table: the one chosen, or the category of my first player.
  const sportLeagues = (leagues ?? []).filter((l) => l.sport === ctx.sport);
  const defaultCat = mine.map((p) => (p.category_id ? catName.get(p.category_id) : undefined)).find(Boolean) ?? sportLeagues[0]?.category;
  const chosen = typeof sp.categoria === "string" && sportLeagues.some((l) => l.category === sp.categoria) ? sp.categoria : defaultCat;
  const { data: table } = chosen ? await supabase.rpc("fantasy_standings", { p_sport: ctx.sport!, p_category: chosen }) : { data: [] };
  const d = (iso: string) => formatDate(iso, ctx.timezone);

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <PageHeader
        title="Fantasy"
        description="Tu liga contra los jugadores de los demás clubes de MAGMA. Sumas puntos con lo que haces en cada partido: goles, minutos, tarjetas y goles encajados."
      />

      {/* Mi perfil de juego */}
      {mine.length === 0 ? (
        <p className="panel p-8 text-lg text-muted-foreground">
          El fantasy es para los jugadores y sus familias. Como parte del club puedes ver la clasificación.
        </p>
      ) : (
        mine.map((p) => {
          const prof = profileOf.get(p.id);
          const pos = positionOf.get(p.id) ?? null;
          const list = gamesOf.get(p.id) ?? [];
          const total = list.filter((g) => g.closed).reduce((s, g) => s + Number((g.breakdown as Breakdown).total ?? 0), 0);
          const live = list.filter((g) => !g.closed).reduce((s, g) => s + Number((g.breakdown as Breakdown).total ?? 0), 0);
          const rank = (table ?? []).find((r) => prof && r.alias === prof.alias);
          return (
            <section key={p.id} aria-labelledby={`fp-${p.id}`} className="grid gap-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <SectionTitle id={`fp-${p.id}`}>{prof ? prof.alias : `${p.first_name}, entra en la liga`}</SectionTitle>
                  {prof ? (
                    <p className="mt-1 text-muted-foreground">
                      {p.first_name} {p.last_name} · {positionLabel(pos)}
                      {prof.dorsal !== null ? ` · dorsal ${prof.dorsal}` : ""}
                      {p.category_id && catName.get(p.category_id) ? ` · ${catName.get(p.category_id)}` : " · sin categoría (pídesela al club)"}
                    </p>
                  ) : null}
                </div>
                {prof ? (
                  <div className="flex gap-4">
                    <Tile label="Puntos" value={String(total)} />
                    <Tile label="Puesto" value={rank ? `${rank.rank}º` : "—"} />
                    {live ? <Tile label="Esta jornada" value={`${live > 0 ? "+" : ""}${live}`} /> : null}
                  </div>
                ) : null}
              </div>

              {prof && list.length > 0 ? (
                <ul className="border-t border-border">
                  {list.map((g) => {
                    const b = g.breakdown as Breakdown;
                    return (
                      <li key={g.game_id} className="grid gap-x-6 gap-y-1 border-b border-border py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                        <span className="min-w-0">
                          <span className="font-medium">
                            vs {g.opponent} · {g.score_for}–{g.score_against}
                          </span>
                          <span className="mt-1 block text-sm text-muted-foreground">
                            {d(g.starts_at)} · {positionLabel(g.player_position)}
                            {g.closed ? "" : " · jornada en curso"} ·{" "}
                            {Object.entries(BREAKDOWN_LABELS)
                              .filter(([k]) => b[k])
                              .map(([k, label]) => `${label} ${b[k] > 0 ? "+" : ""}${b[k]}`)
                              .join(" · ") || "sin puntos"}
                          </span>
                        </span>
                        <span className={cn("figure text-3xl", b.total > 0 ? "text-primary" : "text-muted-foreground")}>
                          {b.total > 0 ? "+" : ""}
                          {b.total}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : prof ? (
                <p className="text-muted-foreground">Aún no hay partidos puntuados. Sumarás desde el próximo partido en el que te convoquen.</p>
              ) : null}

              <details className="panel p-6" open={!prof}>
                <summary className="cursor-pointer font-semibold">{prof ? "Cambiar alias, dorsal o posición" : "Crea tu perfil de juego"}</summary>
                <div className="mt-6">
                  <FantasyProfileForm
                    slug={ctx.slug}
                    playerId={p.id}
                    joined={!!prof}
                    initial={{ alias: prof?.alias ?? suggestAlias(p.first_name, p.last_name, prof?.dorsal), dorsal: prof?.dorsal ?? null, position: pos }}
                  />
                </div>
              </details>
            </section>
          );
        })
      )}

      {/* Clasificación */}
      <section aria-labelledby="t-table" className="grid gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionTitle id="t-table">Clasificación{chosen ? ` · ${chosen}` : ""}</SectionTitle>
          {sportLeagues.length > 1 ? (
            <AutoFilterForm className="w-full max-w-xs">
              <label className="grid gap-1 text-sm font-medium">
                Categoría
                <select
                  name="categoria"
                  defaultValue={chosen}
                  className="field h-12 w-full cursor-pointer appearance-none bg-[image:var(--chevron)] bg-[length:18px] bg-[position:right_0_center] bg-no-repeat pr-8 text-base"
                >
                  {sportLeagues.map((l) => (
                    <option key={l.category} value={l.category}>
                      {l.category}
                    </option>
                  ))}
                </select>
              </label>
            </AutoFilterForm>
          ) : null}
        </div>
        <p className="text-sm text-muted-foreground">Cuenta hasta la última jornada cerrada (el domingo). Solo se ven alias y clubes.</p>
        {(table ?? []).length === 0 ? (
          <p className="panel p-8 text-lg text-muted-foreground">Todavía no hay puntos en esta liga. Se llenará con los partidos de esta temporada.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[32rem] border-collapse text-left">
              <thead>
                <tr className="border-b border-border text-sm text-muted-foreground uppercase">
                  <th className="py-3 pr-4 font-semibold">#</th>
                  <th className="py-3 pr-4 font-semibold">Jugador</th>
                  <th className="py-3 pr-4 font-semibold">Club</th>
                  <th className="px-3 py-3 text-right font-semibold">PJ</th>
                  <th className="px-3 py-3 text-right font-semibold">Puntos</th>
                </tr>
              </thead>
              <tbody>
                {(table ?? []).slice(0, 100).map((r) => (
                  <tr key={r.alias} className={cn("border-b border-border", r.mine && "bg-primary/10")}>
                    <td className="py-3 pr-4 figure text-xl">{r.rank}</td>
                    <th scope="row" className="py-3 pr-4 font-medium">
                      {r.alias}
                      {r.mine ? <span className="ml-2 text-xs text-primary uppercase">Tú</span> : null}
                    </th>
                    <td className="py-3 pr-4 text-muted-foreground">{r.club}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{r.games}</td>
                    <td className="px-3 py-3 text-right figure text-xl">{r.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Cómo se puntúa */}
      <section aria-labelledby="t-rules" className="grid gap-6">
        <SectionTitle id="t-rules">Cómo se puntúa</SectionTitle>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[32rem] border-collapse text-left">
            <thead>
              <tr className="border-b border-border text-sm text-muted-foreground uppercase">
                <th className="py-3 pr-4 font-semibold" />
                {POSITIONS.map((p) => (
                  <th key={p.key} className="px-3 py-3 text-center font-semibold">
                    {p.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SCORING.map((row) => (
                <tr key={row.label} className="border-b border-border">
                  <th scope="row" className="py-3 pr-4 font-medium">
                    {row.label}
                  </th>
                  {row.values.map((v, i) => (
                    <td key={i} className="px-3 py-3 text-center tabular-nums">
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="grid gap-1 text-muted-foreground">
          {SCORING_COMMON.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <p className="text-sm text-muted-foreground">Todo sale del acta: lo que el entrenador apunta en cada partido (minutos, goles y tarjetas) y el resultado.</p>
      </section>
    </div>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="panel grid min-w-24 content-start gap-1 px-5 py-4">
      <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{label}</span>
      <span className="figure text-4xl">{value}</span>
    </div>
  );
}
