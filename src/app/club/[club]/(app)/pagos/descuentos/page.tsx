import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { can } from "@/core/tenant/context";
import { requireTreasury } from "@/modules/treasury/access";
import { DiscountRulesForm } from "@/modules/treasury/components/treasury-forms";

export const metadata: Metadata = { title: "Descuentos" };

export default function DiscountsPage(props: PageProps<"/club/[club]/pagos/descuentos">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Discounts params={props.params} />
    </Suspense>
  );
}

async function Discounts({ params }: { params: PageProps<"/club/[club]/pagos/descuentos">["params"] }) {
  const { club } = await params;
  const { ctx } = await requireTreasury(club);
  const supabase = await createClient();
  const [{ data: rules }, { data: preview }, { data: players }] = await Promise.all([
    supabase.from("treasury_settings").select("sibling_second_pct, sibling_third_pct, large_family_pct").eq("club_id", ctx.clubId).maybeSingle(),
    supabase.rpc("club_discount_preview", { p_club: ctx.clubId }),
    supabase.from("players").select("id, first_name, last_name, birth_date, large_family").eq("club_id", ctx.clubId).eq("status", "active"),
  ]);
  const byId = new Map((players ?? []).map((p) => [p.id, p]));
  const rows = (preview ?? []).filter((r) => byId.has(r.player_id));
  const families = new Map<string, typeof rows>();
  for (const r of rows) if (r.family_size > 1) families.set(r.family_id, [...(families.get(r.family_id) ?? []), r]);
  const sortedFamilies = [...families.values()]
    .map((f) => f.sort((a, b) => a.family_rank - b.family_rank))
    .sort((a, b) => (byId.get(a[0].player_id)?.last_name ?? "").localeCompare(byId.get(b[0].player_id)?.last_name ?? "", "es"));
  const largeFamilies = rows.filter((r) => byId.get(r.player_id)?.large_family);
  const name = (id: string) => {
    const p = byId.get(id);
    return p ? `${p.first_name} ${p.last_name}` : "";
  };
  const base = `/club/${ctx.slug}/pagos`;
  const settings = rules ?? { sibling_second_pct: 0, sibling_third_pct: 0, large_family_pct: 0 };
  const active = settings.sibling_second_pct + settings.sibling_third_pct + settings.large_family_pct > 0;

  const discountLabel = (r: (typeof rows)[number]) =>
    r.pct > 0 ? <span className="figure text-xl">−{r.pct} %</span> : <span className="text-sm text-muted-foreground">cuota entera</span>;

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-16">
      <div className="grid gap-10">
        <BackLink href={base}>Pagos</BackLink>
        <PageHeader
          title="Descuentos"
          description="Se aplican solos al crear cada recibo, en las cuotas que los admiten. Si a un jugador le tocan varios, se aplica el mayor: no se suman."
        />
      </div>

      <section aria-labelledby="t-rules" className="grid gap-8">
        <SectionTitle id="t-rules">Reglas del club</SectionTitle>
        {can(ctx, "club.manage") ? (
          <DiscountRulesForm slug={ctx.slug} rules={settings} />
        ) : (
          <p className="text-muted-foreground">
            2.º hermano: {settings.sibling_second_pct} % · 3.º y siguientes: {settings.sibling_third_pct} % · familia numerosa: {settings.large_family_pct} %
          </p>
        )}
        <p className="max-w-3xl text-sm text-muted-foreground">
          Cuentan como hermanos los jugadores en activo que comparten tutor en la app o el mismo correo de contacto. Paga la cuota entera el mayor; los
          demás, por fecha de nacimiento. La familia numerosa se marca en la ficha económica de cada jugador. Un importe puesto a mano en una ficha manda
          sobre estas reglas.
        </p>
      </section>

      <section aria-labelledby="t-families" className="grid gap-8">
        <SectionTitle id="t-families">
          Hermanos <span className="ml-3 text-muted-foreground">{sortedFamilies.length}</span>
        </SectionTitle>
        {sortedFamilies.length === 0 ? (
          <p className="text-muted-foreground">No hay hermanos en el club, o falta el correo de contacto o el tutor en sus fichas.</p>
        ) : (
          <ul className="border-t border-border">
            {sortedFamilies.map((family) => (
              <li key={family[0].family_id} className="grid gap-2 border-b border-border py-5">
                {family.map((r) => (
                  <div key={r.player_id} className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-baseline gap-4">
                    <span className="figure text-muted-foreground">{r.family_rank}.º</span>
                    <Link href={`${base}/players/${r.player_id}`} className="display truncate text-2xl hover:underline">
                      {name(r.player_id)}
                    </Link>
                    {active ? discountLabel(r) : null}
                  </div>
                ))}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="t-large" className="grid gap-8">
        <SectionTitle id="t-large">
          Familia numerosa <span className="ml-3 text-muted-foreground">{largeFamilies.length}</span>
        </SectionTitle>
        {largeFamilies.length === 0 ? (
          <p className="text-muted-foreground">Nadie marcado todavía. Se marca en la ficha económica de cada jugador.</p>
        ) : (
          <ul className="border-t border-border">
            {largeFamilies.map((r) => (
              <li key={r.player_id} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4 border-b border-border py-4">
                <Link href={`${base}/players/${r.player_id}`} className="display truncate text-2xl hover:underline">
                  {name(r.player_id)}
                </Link>
                {active ? discountLabel(r) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
