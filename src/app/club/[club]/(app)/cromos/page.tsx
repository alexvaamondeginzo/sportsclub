import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ComingSoon } from "@/components/layout/coming-soon";
import { PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { isPlatformAdmin, requireUser } from "@/core/auth/session";
import { clubAssetUrl } from "@/core/branding/assets";
import { createClient } from "@/core/db/server";
import { requireTenant } from "@/core/tenant/context";
import { cn } from "@/lib/utils";
import { fantasySport } from "@/modules/fantasy/catalog";
import { openPack } from "@/modules/stickers/actions";
import { KIND_LABELS, TIERS, packWeekStart, tierInfo, type Rarity } from "@/modules/stickers/catalog";
import { StickerCard, type StickerView } from "@/modules/stickers/components/sticker-card";
import { signPhotos } from "@/modules/stickers/photos";

export const metadata: Metadata = { title: "Cromos" };

export default function StickersPage(props: PageProps<"/club/[club]/cromos">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Stickers params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Stickers({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/cromos">["params"];
  searchParams: PageProps<"/club/[club]/cromos">["searchParams"];
}) {
  const { club } = await params;
  const sp = await searchParams;
  const ctx = await requireTenant(club);
  if (!ctx.modules.has("stickers") || !ctx.modules.has("fantasy") || !fantasySport(ctx.sport)) notFound();
  const user = await requireUser();
  // Still in progress: only the platform admins get in.
  if (!(await isPlatformAdmin())) return <ComingSoon title="Cromos" />;
  const supabase = await createClient();

  // My players in the Fantasy (myself, or the children I look after).
  const [{ data: own }, { data: links }] = await Promise.all([
    supabase.from("players").select("id, first_name").eq("club_id", ctx.clubId).eq("user_id", user.id),
    supabase.from("player_guardians").select("player_id").eq("club_id", ctx.clubId).eq("user_id", user.id),
  ]);
  const linkIds = (links ?? []).map((l) => l.player_id);
  const { data: guarded } = linkIds.length ? await supabase.from("players").select("id, first_name").in("id", linkIds) : { data: [] };
  const family = [...(own ?? []), ...(guarded ?? [])].filter((p, i, all) => all.findIndex((x) => x.id === p.id) === i);
  const { data: profiles } = family.length
    ? await supabase.from("fantasy_profiles").select("player_id, alias").in("player_id", family.map((p) => p.id))
    : { data: [] };
  const players = family.filter((p) => (profiles ?? []).some((f) => f.player_id === p.id));
  const alias = new Map((profiles ?? []).map((f) => [f.player_id, f.alias]));

  const header = (
    <PageHeader
      title="Cromos"
      description="Cada lunes, al cerrarse la jornada del Fantasy, tienes un sobre nuevo. Cuanto mejor juegues esa semana, mejor sobre."
    />
  );
  if (players.length === 0) {
    return (
      <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
        {header}
        <p className="panel p-8 text-lg text-muted-foreground">
          Los cromos son para los jugadores del Fantasy.{" "}
          <Link href={`/club/${ctx.slug}/fantasy`} className="underline underline-offset-4">
            Entra en la liga
          </Link>{" "}
          y desde la próxima jornada recibirás tu sobre cada semana.
        </p>
        <TierList />
      </div>
    );
  }

  const chosen = players.find((p) => p.id === sp.jugador) ?? players[0];
  const week = packWeekStart();
  const [{ data: album }, { data: thisWeek }] = await Promise.all([
    supabase.rpc("sticker_album", { p_player: chosen.id }),
    supabase.from("sticker_packs").select("id, tier, points, rank, of_players").eq("player_id", chosen.id).eq("week_start", week).maybeSingle(),
  ]);
  const shownPackId = typeof sp.sobre === "string" ? sp.sobre : null;
  const { data: packCards } = shownPackId
    ? await supabase.from("sticker_pack_cards").select("slot, card_id, is_new").eq("pack_id", shownPackId).order("slot")
    : { data: [] };

  const cards = album ?? [];
  const photos = await signPhotos(cards.map((c) => c.photo_path));
  const views: StickerView[] = cards.map((c, i) => ({
    id: c.card_id,
    number: i + 1,
    kind: c.kind,
    title: c.title,
    subtitle: c.subtitle,
    rarity: c.rarity as Rarity,
    color: c.color,
    photoUrl: c.photo_path ? (photos.get(c.photo_path) ?? null) : null,
    logoUrl: clubAssetUrl(c.logo_path),
    copies: c.copies,
  }));
  const byId = new Map(views.map((v) => [v.id, v]));
  const owned = views.filter((v) => v.copies > 0).length;
  const repeated = views.reduce((s, v) => s + Math.max(0, v.copies - 1), 0);
  const packTier = thisWeek ? tierInfo(thisWeek.tier) : null;

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      {header}

      {players.length > 1 ? (
        <nav aria-label="Jugador" className="flex flex-wrap gap-2">
          {players.map((p) => (
            <Link
              key={p.id}
              href={`/club/${ctx.slug}/cromos?jugador=${p.id}`}
              aria-current={p.id === chosen.id ? "page" : undefined}
              className={cn("rounded-full border px-4 py-2 text-sm", p.id === chosen.id ? "border-primary text-primary" : "border-border text-muted-foreground")}
            >
              {alias.get(p.id)} · {p.first_name}
            </Link>
          ))}
        </nav>
      ) : null}

      {/* Sobre de la semana */}
      <section aria-labelledby="t-pack" className="grid gap-6">
        <SectionTitle id="t-pack">Sobre de la semana</SectionTitle>
        {sp.sinsobre ? (
          <p role="status" className="panel p-6 text-muted-foreground">
            Esta semana no hay sobre: solo lo reciben quienes jugaron en la última jornada (y ya estaban en el Fantasy con su posición).
          </p>
        ) : null}
        {shownPackId && packCards && packCards.length > 0 ? (
          <div className="grid gap-4">
            {packTier ? (
              <p className="text-lg">
                <span className="display text-2xl" style={{ color: packTier.color }}>
                  {packTier.name}
                </span>{" "}
                <span className="text-muted-foreground">
                  · {thisWeek!.points} puntos, puesto {thisWeek!.rank} de {thisWeek!.of_players} en la jornada
                </span>
              </p>
            ) : null}
            <ul className="grid grid-cols-2 gap-4 [perspective:900px] sm:grid-cols-3 lg:grid-cols-6">
              {packCards.map((pc, i) => {
                const v = byId.get(pc.card_id);
                return v ? (
                  <li key={pc.slot} className="sticker-reveal" style={{ animationDelay: `${i * 0.25}s` }}>
                    <StickerCard s={{ ...v, isNew: pc.is_new }} />
                  </li>
                ) : null;
              })}
            </ul>
          </div>
        ) : thisWeek ? (
          <p className="text-muted-foreground">
            Ya has abierto el sobre de esta semana ({tierInfo(thisWeek.tier).name}).{" "}
            <Link href={`/club/${ctx.slug}/cromos?jugador=${chosen.id}&sobre=${thisWeek.id}`} className="underline underline-offset-4">
              Volver a verlo
            </Link>
            . El próximo, el lunes.
          </p>
        ) : !sp.sinsobre ? (
          <form action={openPack} className="panel grid justify-items-start gap-4 p-8">
            <input type="hidden" name="slug" value={ctx.slug} />
            <input type="hidden" name="playerId" value={chosen.id} />
            <p className="text-lg">Tu sobre de la última jornada te está esperando.</p>
            <Button type="submit" size="lg">
              Abrir sobre
            </Button>
          </form>
        ) : null}
      </section>

      {/* Colección */}
      <section aria-labelledby="t-album" className="grid gap-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionTitle id="t-album">Mi colección</SectionTitle>
          <p className="text-muted-foreground">
            <span className="figure text-3xl text-foreground">{owned}</span> de {views.length} cromos
            {repeated ? ` · ${repeated} repetidos` : ""}
          </p>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
          <div className="h-full rounded-full bg-primary" style={{ width: `${views.length ? (owned / views.length) * 100 : 0}%` }} />
        </div>
        {(["club", "stadium", "player", "special"] as const).map((kind) => {
          const list = views.filter((v) => v.kind === kind);
          if (list.length === 0) return null;
          return (
            <div key={kind} className="grid gap-4">
              <h3 className="display text-2xl">
                {KIND_LABELS[kind]} <span className="text-muted-foreground">· {list.filter((v) => v.copies > 0).length}/{list.length}</span>
              </h3>
              <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
                {list.map((v) => (
                  <li key={v.id}>
                    <StickerCard s={v} />
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
        {views.length === 0 ? <p className="text-muted-foreground">El álbum se llena con el primer sobre.</p> : null}
      </section>

      <TierList />
    </div>
  );
}

function TierList() {
  return (
    <section aria-labelledby="t-tiers" className="grid gap-4">
      <SectionTitle id="t-tiers">Los sobres</SectionTitle>
      <ul className="grid gap-3 sm:grid-cols-5">
        {TIERS.map((t) => (
          <li key={t.tier} className="panel grid gap-1 p-5">
            <span className="display text-xl" style={{ color: t.color }}>
              {t.name}
            </span>
            <span className="text-sm text-muted-foreground">{t.share}</span>
            <span className="text-sm">{t.count} cromos</span>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">
        Cuenta la jornada, no la temporada: cualquiera puede tener una gran semana. Los mejores sobres traen más cromos raros, épicos y legendarios.
      </p>
    </section>
  );
}
