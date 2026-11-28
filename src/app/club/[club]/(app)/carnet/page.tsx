import type { Metadata } from "next";
import QRCode from "qrcode";
import { Suspense } from "react";
import { BackLink, PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { publicEnv } from "@/core/env";
import { requireTenant } from "@/core/tenant/context";
import { cardToken } from "@/modules/families/card-token";
import { RenewCardButton } from "@/modules/families/components/forms";
import { myPlayers } from "@/modules/families/queries";

export const metadata: Metadata = { title: "Carnet" };

export default function CardPage(props: PageProps<"/club/[club]/carnet">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Cards params={props.params} />
    </Suspense>
  );
}

async function Cards({ params }: { params: PageProps<"/club/[club]/carnet">["params"] }) {
  const { club } = await params;
  const ctx = await requireTenant(club);
  const mine = await myPlayers(ctx.clubId);
  const supabase = await createClient();
  const ids = mine.map((p) => p.id);
  const [{ data: cards }, { data: cats }, { data: season }] = await Promise.all([
    ids.length ? supabase.from("player_cards").select("player_id, version, issued_at").in("player_id", ids) : Promise.resolve({ data: [] }),
    supabase.from("categories").select("id, name").eq("club_id", ctx.clubId),
    supabase.from("seasons").select("name").eq("club_id", ctx.clubId).eq("is_current", true).maybeSingle(),
  ]);
  const card = new Map((cards ?? []).map((c) => [c.player_id, c]));
  const cat = new Map((cats ?? []).map((c) => [c.id, c.name]));
  const site = publicEnv().NEXT_PUBLIC_SITE_URL;
  const qr = new Map<string, string>();
  const verify = new Map<string, string>();
  for (const c of cards ?? []) {
    const url = new URL(`/c/${cardToken(c.player_id, c.version)}`, site).toString();
    verify.set(c.player_id, url);
    qr.set(c.player_id, await QRCode.toString(url, { type: "svg", errorCorrectionLevel: "M", margin: 1, color: { dark: "#000000", light: "#ffffff" } }));
  }

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-12">
      <div className="grid gap-6">
        <BackLink href={`/club/${ctx.slug}/mi-semana`}>Mi semana</BackLink>
        <PageHeader
          title={mine.length === 1 ? "Carnet" : "Carnets"}
          description="Enséñalo en una competición o un torneo: al escanear el código se ve que es válido, con el nombre, el club, la categoría y la temporada. Nada más."
        />
      </div>
      {mine.length === 0 ? <p className="panel p-8 text-lg text-muted-foreground">No tienes ningún jugador vinculado.</p> : null}
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-2">
        {mine.map((p) => {
          const c = card.get(p.id);
          const svg = qr.get(p.id);
          return (
            <li key={p.id} className="grid gap-4">
              <article
                aria-label={`Carnet de ${p.first_name} ${p.last_name}`}
                className="relative grid overflow-hidden rounded-[1.4rem] p-6 text-white shadow-lg"
                style={{ background: `linear-gradient(135deg, ${ctx.branding.primaryColor}, #000 85%)` }}
              >
                <p className="text-sm tracking-wide text-white/75">{ctx.branding.displayName}</p>
                <div className="mt-6 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-5">
                  <div className="min-w-0">
                    <p className="display text-[clamp(2rem,6vw,2.75rem)] leading-none break-words">{p.first_name}</p>
                    <p className="display text-2xl break-words text-white/90">{p.last_name}</p>
                    <dl className="mt-5 grid gap-1 text-sm">
                      <div className="flex gap-2">
                        <dt className="text-white/70">Categoría</dt>
                        <dd>{(p.category_id && cat.get(p.category_id)) || "—"}</dd>
                      </div>
                      <div className="flex gap-2">
                        <dt className="text-white/70">Temporada</dt>
                        <dd>{season?.name ?? "—"}</dd>
                      </div>
                      {c ? (
                        <div className="flex gap-2">
                          <dt className="text-white/70">N.º</dt>
                          <dd className="tabular-nums">
                            {p.id.slice(0, 4).toUpperCase()}-{c.version}
                          </dd>
                        </div>
                      ) : null}
                    </dl>
                  </div>
                  {svg ? (
                    <div
                      role="img"
                      aria-label="Código QR del carnet"
                      className="size-36 rounded-xl bg-white p-1.5 [&>svg]:size-full"
                      dangerouslySetInnerHTML={{ __html: svg }}
                    />
                  ) : (
                    <div className="flex size-36 items-center justify-center rounded-xl border border-white/40 p-3 text-center text-sm text-white/80">
                      Sin carnet todavía
                    </div>
                  )}
                </div>
              </article>
              {verify.get(p.id) ? (
                <a href={verify.get(p.id)} target="_blank" rel="noopener" className="text-sm underline underline-offset-4">
                  Ver lo que sale al escanearlo
                </a>
              ) : null}
              {p.canManage ? (
                <RenewCardButton slug={ctx.slug} playerId={p.id} issued={Boolean(c)} />
              ) : !c ? (
                <p className="text-sm text-muted-foreground">Lo crea la familia que gestiona a {p.first_name}.</p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
