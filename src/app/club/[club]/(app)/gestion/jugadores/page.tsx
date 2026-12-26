import type { Metadata } from "next";
import Link from "next/link";
import { AutoFilterForm } from "@/components/forms/auto-filter-form";
import { EmptyState } from "@/components/layout/empty-state";
import { Suspense } from "react";
import { Search, SearchX, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { createClient } from "@/core/db/server";
import { can, requireTenant } from "@/core/tenant/context";
import { notFound } from "next/navigation";
import { ageOn, PLAYER_STATUS_LABELS, PLAYER_STATUSES } from "@/modules/players/catalog";
import { applyFilters, readFilters } from "@/modules/players/filters";
import { getCatalogs } from "@/modules/players/queries";
import { InviteFamilies } from "@/modules/players/components/invite-families";

export const metadata: Metadata = { title: "Jugadores" };

export default function PlayersPage(props: PageProps<"/club/[club]/gestion/jugadores">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Players params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

const select = "field h-11 cursor-pointer appearance-none bg-[image:var(--chevron)] bg-[length:16px] bg-[position:right_0_center] bg-no-repeat pr-7 pl-0 text-base";

async function Players({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/gestion/jugadores">["params"];
  searchParams: PageProps<"/club/[club]/gestion/jugadores">["searchParams"];
}) {
  const { club } = await params;
  const sp = await searchParams;
  const ctx = await requireTenant(club);
  if (!ctx.modules.has("players") || !(can(ctx, "players.read.all") || can(ctx, "players.read.assigned"))) notFound();

  const supabase = await createClient();
  const writer = can(ctx, "players.write");
  const [{ data }, catalogs, { data: pendingFamilies }, { count: newRegistrations }] = await Promise.all([
    supabase.rpc("club_player_list", { p_club: ctx.clubId }),
    getCatalogs(ctx.clubId),
    writer ? supabase.rpc("invite_pending_families", { p_club: ctx.clubId, p_dry_run: true }) : Promise.resolve({ data: null }),
    writer
      ? supabase.from("registration_requests").select("id", { count: "exact", head: true }).eq("club_id", ctx.clubId).eq("status", "new")
      : Promise.resolve({ count: 0 }),
  ]);
  const toInvite = pendingFamilies ?? [];
  const all = data ?? [];
  const filters = readFilters(sp);
  const rows = applyFilters(all, filters);
  const cat = new Map(catalogs.categories.map((c) => [c.id, c.name]));
  const lvl = new Map(catalogs.levels.map((l) => [l.id, l.name]));
  const grp = new Map(catalogs.groups.map((g) => [g.id, g.name]));
  const base = `/club/${ctx.slug}/gestion/jugadores`;
  const filtered = filters.q || filters.category || filters.level || filters.group || filters.status !== "current";

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <PageHeader
        title="Jugadores"
      >
        <div className="flex flex-wrap gap-3">
          {writer ? (
            <>
              <Button asChild>
                <Link href={`${base}/new`}>Nuevo jugador</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href={`${base}/import`}>Importar</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href={`/club/${ctx.slug}/gestion/inscripciones`}>
                  Inscripciones online{newRegistrations ? ` (${newRegistrations} nuevas)` : ""}
                </Link>
              </Button>
            </>
          ) : null}
          {can(ctx, "players.read.all") ? (
            <Button asChild variant="outline">
              <a href={`${base}/export`} download>
                Exportar CSV
              </a>
            </Button>
          ) : null}
        </div>
      </PageHeader>

      {sp.deleted ? (
        <p role="status" className="px-4 py-3 shadow-[inset_2px_0_0_var(--foreground)]">
          Ficha eliminada.
        </p>
      ) : null}

      {writer && toInvite.length > 0 ? (
        <InviteFamilies slug={ctx.slug} families={toInvite.length} players={toInvite.reduce((n, r) => n + r.player_count, 0)} />
      ) : null}

      <AutoFilterForm className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))_auto] lg:items-end" role="search" aria-label="Filtrar jugadores">
        <label className="grid gap-1">
          <span className="text-sm text-muted-foreground">Buscar</span>
          <span className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-0 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input type="search" name="q" defaultValue={filters.q} placeholder="Nombre o apellidos" className="field h-11 w-full pl-6 text-base" />
          </span>
        </label>
        <label className="grid gap-1">
          <span className="text-sm text-muted-foreground">Categoría</span>
          <select name="categoria" defaultValue={filters.category} className={select}>
            <option value="">Todas</option>
            {catalogs.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value="none">Sin categoría</option>
          </select>
        </label>
        <label className="grid gap-1">
          <span className="text-sm text-muted-foreground">Nivel</span>
          <select name="nivel" defaultValue={filters.level} className={select}>
            <option value="">Todos</option>
            {catalogs.levels.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1">
          <span className="text-sm text-muted-foreground">Grupo</span>
          <select name="grupo" defaultValue={filters.group} className={select}>
            <option value="">Todos</option>
            {catalogs.groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1">
          <span className="text-sm text-muted-foreground">Estado</span>
          <select name="estado" defaultValue={filters.status} className={select}>
            <option value="current">Activos y a prueba</option>
            {PLAYER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {PLAYER_STATUS_LABELS[s]}
              </option>
            ))}
            <option value="all">Todos</option>
          </select>
        </label>
        <div className="flex gap-2">
          {/* The list updates by itself; the button stays for keyboards and no JavaScript. */}
          <Button type="submit" variant="outline" className="sr-only">
            Filtrar
          </Button>
          {filtered ? (
            <Button asChild variant="ghost">
              <Link href={base}>Quitar filtros</Link>
            </Button>
          ) : null}
        </div>
      </AutoFilterForm>

      <section aria-labelledby="t-list">
        <h2 id="t-list" className="sr-only">
          Resultados
        </h2>
        <p className="display mb-4 text-2xl text-muted-foreground" aria-live="polite">
          {rows.length === 1 ? "1 jugador" : `${rows.length} jugadores`}
          {filtered ? ` de ${all.length}` : ""}
        </p>
        {rows.length === 0 ? (
          <EmptyState
            icon={all.length === 0 ? Users : SearchX}
            title={all.length === 0 ? "Sin jugadores" : "Ningún jugador coincide"}
            action={
              all.length === 0 && writer ? (
                <div className="flex flex-wrap justify-center gap-3">
                  <Button asChild>
                    <Link href={`${base}/new`}>Nuevo jugador</Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link href={`${base}/import`}>Importar desde Excel</Link>
                  </Button>
                </div>
              ) : null
            }
          >
            {all.length === 0
              ? writer
                ? "Da de alta el primero o impórtalos todos desde un Excel."
                : `Cuando haya jugadores en tus ${ctx.terms.groups.toLowerCase()}, aparecerán aquí.`
              : "Prueba con otro nombre o quita alguno de los filtros."}
          </EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Jugador</TableHead>
                <TableHead>Edad</TableHead>
                <TableHead>Categoría</TableHead>
                <TableHead>{ctx.terms.groups}</TableHead>
                <TableHead>Familia</TableHead>
                <TableHead>
                  <span className="sr-only">Abrir</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((p) => (
                <TableRow key={p.id} className="relative">
                  <TableCell>
                    <Link
                      href={`${base}/${p.id}`}
                      className="display block text-2xl outline-none after:absolute after:inset-0 focus-visible:underline"
                    >
                      {p.last_name}, {p.first_name}
                    </Link>
                    <span className="flex gap-2 text-sm text-muted-foreground">
                      {p.level_id ? lvl.get(p.level_id) : null}
                      {p.status !== "active" ? <Badge variant="outline">{PLAYER_STATUS_LABELS[p.status]}</Badge> : null}
                    </span>
                  </TableCell>
                  <TableCell className="tabular-nums">{p.birth_date ? ageOn(p.birth_date) : "—"}</TableCell>
                  <TableCell>{p.category_id ? cat.get(p.category_id) : <span className="text-muted-foreground">—</span>}</TableCell>
                  <TableCell className="max-w-56 truncate text-muted-foreground">
                    {(p.group_ids ?? []).map((g) => grp.get(g)).filter(Boolean).join(", ") || "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {p.has_account ? "Cuenta propia" : p.guardians === 0 ? "Sin tutores" : p.guardians === 1 ? "1 tutor" : `${p.guardians} tutores`}
                  </TableCell>
                  <TableCell className="w-8 text-right">
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
    </div>
  );
}
