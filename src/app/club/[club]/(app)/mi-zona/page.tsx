import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Check } from "lucide-react";
import { SectionTitle } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS } from "@/core/auth/roles";
import { getSessionUser } from "@/core/auth/session";
import { DEFAULT_BRAND } from "@/core/branding/theme";
import { createClient } from "@/core/db/server";
import { can, getTenantContext, requireTenant, type TenantContext } from "@/core/tenant/context";
import { ageOn } from "@/modules/players/catalog";
import { FamilyUpcoming } from "@/modules/training/components/family-upcoming";
import { FamilyPayments } from "@/modules/treasury/components/family-payments";
import { UnreadAnnouncements } from "@/modules/announcements/components/unread-announcements";
import { visibleNav } from "@/modules/registry";
import { BrandArt } from "@/modules/site/components/sections";
import { getSiteSettings } from "@/modules/site/public";

// A layout's title template does not apply to the page in its own segment.
export async function generateMetadata(props: PageProps<"/club/[club]/mi-zona">): Promise<Metadata> {
  const { club } = await props.params;
  const ctx = await getTenantContext(club);
  return { title: ctx ? { absolute: `Inicio · ${ctx.branding.displayName}` } : "Inicio" };
}

const MODULES: Record<string, { label: string; description: string }> = {
  players: { label: "Jugadores", description: "Fichas, categorías y familias" },
  coaches: { label: "Equipo técnico", description: "Entrenadores, grupos y horas" },
  training: { label: "Entrenamientos", description: "Calendario, convocatorias y asistencia" },
  treasury: { label: "Tesorería", description: "Cuotas, cobros y pagos" },
  comms: { label: "Avisos", description: "Comunicados a grupos y familias" },
  bookings: { label: "Reservas", description: "Pistas, horarios y normas del club" },
  tournaments: { label: "Torneos", description: "Inscripciones, cuadros y resultados" },
};

export default function ClubHome(props: PageProps<"/club/[club]/mi-zona">) {
  return (
    <Suspense fallback={<Skeleton className="h-[70vh] w-full" />}>
      <Home params={props.params} />
    </Suspense>
  );
}

async function Home({ params }: { params: PageProps<"/club/[club]/mi-zona">["params"] }) {
  const { club } = await params;
  const ctx = await requireTenant(club);
  const [user, site] = await Promise.all([getSessionUser(), getSiteSettings(ctx.clubId)]);
  const firstName = user?.fullName.split(" ")[0];
  const admin = can(ctx, "members.manage");
  const nav = visibleNav(ctx);
  const family = ctx.roles.includes("guardian") || ctx.roles.includes("player");
  const sections = [
    ...(admin ? [["resumen", "Resumen"], ["primeros-pasos", "Primeros pasos"]] : []),
    ...(!admin && family && ctx.modules.has("players") ? [["familia", "Tus jugadores"]] : []),
    ["modulos", "Tu club"],
  ];

  return (
    <>
      {/* Same stage as the club's website: its cover photo, or the brand colour. */}
      <section className="site-stage relative isolate overflow-hidden">
        {site?.heroUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={site.heroUrl} alt="" className="absolute inset-0 -z-20 size-full object-cover" />
        ) : (
          <BrandArt className="-z-20" />
        )}
        <div aria-hidden className="site-shade absolute inset-0 -z-10" />
        <div className="mx-auto max-w-[1240px] px-5 pt-16 pb-14 md:px-8 md:pt-24 md:pb-20">
          <p className="flex items-center gap-3 text-[0.82rem] font-semibold tracking-[0.22em] text-white/90 uppercase">
            <span aria-hidden className="h-[3px] w-10 rounded-full bg-[var(--site-brand-light)]" />
            {firstName ? `Hola, ${firstName}` : "Hola"}
          </p>
          <h1 className="mt-5 max-w-5xl text-[clamp(3rem,8vw,7rem)] leading-[0.86] break-words text-white">{ctx.branding.displayName}</h1>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
            {admin ? (
              <Link
                href={`/club/${ctx.slug}/gestion/miembros`}
                className="inline-flex min-h-12 items-center rounded-full bg-white px-6 font-semibold text-[#111] transition hover:bg-white/90"
              >
                Invitar al equipo
              </Link>
            ) : null}
            <p className="text-lg text-white/85">{ctx.roles.map((r) => ROLE_LABELS[r]).join(" · ")}</p>
          </div>
        </div>
      </section>

      <nav aria-label="Secciones de la página" className="sticky top-0 z-20 border-b border-border bg-white/95 backdrop-blur">
        <ul className="no-scrollbar mx-auto flex max-w-[1240px] gap-8 overflow-x-auto px-5 py-4 md:px-8">
          {sections.map(([id, label]) => (
            <li key={id} className="shrink-0">
              <a href={`#${id}`} className="display text-xl text-muted-foreground transition-colors hover:text-foreground">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mx-auto grid w-full max-w-[1240px] grid-cols-[minmax(0,1fr)] gap-20 px-5 py-16 md:gap-28 md:px-8 md:py-20">
        {ctx.modules.has("comms") ? <UnreadAnnouncements ctx={ctx} /> : null}
        {admin ? <AdminOverview ctx={ctx} /> : <MemberOverview ctx={ctx} />}

        <section id="modulos" aria-labelledby="t-modulos" className="scroll-mt-28">
          <SectionTitle id="t-modulos">Tu club</SectionTitle>
          <ul className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
            {[...ctx.modules].map((m, i) => {
              const mod = MODULES[m];
              // The card opens the module's section when this person can see it.
              const entry = nav.find((n) => n.module === m);
              const lead = i === 0;
              const body = (
                <>
                  <span className={`display min-w-0 text-[clamp(2.25rem,5vw,3.6rem)] break-words ${lead ? "text-white" : ""}`}>{mod?.label ?? m}</span>
                  <span className={`mt-2 flex flex-wrap items-center justify-between gap-2 ${lead ? "text-white/85" : "text-muted-foreground"}`}>
                    {mod?.description}
                    {entry ? <ArrowRight aria-hidden className="size-6 transition-transform group-hover:translate-x-1" strokeWidth={1.5} /> : null}
                  </span>
                </>
              );
              // The first card in the club's colour, the rest as white cards.
              const card = `relative isolate flex min-h-52 max-w-full flex-col justify-end overflow-hidden rounded-[1.25rem] p-7 ${lead ? "" : "site-card"}`;
              const style = lead ? { background: "linear-gradient(150deg, var(--site-brand), var(--site-brand-deep))" } : undefined;
              return (
                <li key={m}>
                  {entry ? (
                    <Link href={`/club/${ctx.slug}${entry.path}`} className={`group site-lift ${card}`} style={style}>
                      {body}
                    </Link>
                  ) : (
                    <div className={card} style={style}>
                      {body}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </>
  );
}

async function AdminOverview({ ctx }: { ctx: TenantContext }) {
  const supabase = await createClient();
  const [{ data: members }, { count: pending }, { count: playerCount }] = await Promise.all([
    supabase.rpc("club_member_list", { p_club: ctx.clubId }),
    supabase
      .from("invitations")
      .select("id", { count: "exact", head: true })
      .eq("club_id", ctx.clubId)
      .is("accepted_at", null)
      .is("revoked_at", null)
      .gt("expires_at", new Date().toISOString()),
    ctx.modules.has("players")
      ? supabase.from("players").select("id", { count: "exact", head: true }).eq("club_id", ctx.clubId).eq("status", "active")
      : Promise.resolve({ count: null }),
  ]);
  const active = (members ?? []).filter((m) => m.status === "active");
  const people = new Set(active.map((m) => m.user_id)).size;
  const staff = new Set(active.filter((m) => ["admin", "coach", "assistant"].includes(m.role)).map((m) => m.user_id)).size;
  const modules = ctx.modules.size;

  const steps = [
    { done: ctx.branding.primaryColor !== DEFAULT_BRAND.primary, label: "Pon los colores y el nombre de tu club", href: "/gestion/ajustes" },
    { done: staff > 1, label: "Invita a tus entrenadores", href: "/gestion/miembros" },
    ...(ctx.modules.has("players") ? [{ done: (playerCount ?? 0) > 0, label: "Da de alta o importa a tus jugadores", href: "/gestion/jugadores" }] : []),
  ];
  const stats = [
    { v: people, l: people === 1 ? "Persona con acceso" : "Personas con acceso" },
    { v: staff, l: "Del equipo técnico" },
    { v: pending ?? 0, l: pending === 1 ? "Invitación pendiente" : "Invitaciones pendientes" },
    ctx.modules.has("players")
      ? { v: playerCount ?? 0, l: playerCount === 1 ? "Jugador activo" : "Jugadores activos" }
      : { v: modules, l: modules === 1 ? "Módulo activo" : "Módulos activos" },
  ];

  return (
    <>
      <section id="resumen" aria-labelledby="t-resumen" className="scroll-mt-28">
        <SectionTitle id="t-resumen">Resumen</SectionTitle>
        <dl className="mt-10 grid grid-cols-2 gap-y-10 lg:grid-cols-4">
          {stats.map((s, i) => (
            <div key={s.l} className={i % 2 === 1 || i === 2 ? "min-w-0 border-l border-border pl-6 lg:pl-8" : "min-w-0 pr-4"}>
              <dd className="figure text-[clamp(3.5rem,8vw,7rem)]">{s.v}</dd>
              <dt className="mt-3 text-muted-foreground">{s.l}</dt>
            </div>
          ))}
        </dl>
      </section>

      <section id="primeros-pasos" aria-labelledby="t-pasos" className="scroll-mt-28">
        <SectionTitle id="t-pasos">Primeros pasos</SectionTitle>
        <ol className="mt-10 border-t border-border">
          {steps.map((s, i) => (
            <li key={s.href} className="border-b border-border">
              <Link href={`/club/${ctx.slug}${s.href}`} className="group flex items-center gap-6 py-6 transition-colors hover:bg-muted/60">
                <span className="figure w-12 shrink-0 text-5xl text-muted-foreground" aria-hidden>
                  {s.done ? <Check className="size-9 text-foreground" strokeWidth={1.5} /> : i + 1}
                </span>
                <span className={s.done ? "display flex-1 text-3xl text-muted-foreground line-through decoration-2" : "display flex-1 text-3xl"}>
                  {s.label}
                </span>
                <span className="sr-only">{s.done ? "(hecho)" : "(pendiente)"}</span>
                <ArrowRight className="size-6 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden strokeWidth={1.5} />
              </Link>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

async function MemberOverview({ ctx }: { ctx: TenantContext }) {
  const family = ctx.roles.includes("guardian") || ctx.roles.includes("player");
  const staff = can(ctx, "players.read.assigned") || can(ctx, "players.read.all");
  if (!ctx.modules.has("players") || (!family && !staff)) {
    return (
      <section className="max-w-3xl">
        <p className="text-2xl leading-snug text-foreground/85">
          Ya formas parte de {ctx.branding.displayName}. Aquí verás tus entrenamientos, tu asistencia y tus cuotas en cuanto el club active esas
          secciones.
        </p>
      </section>
    );
  }

  const supabase = await createClient();
  // RLS returns exactly the players this person may see.
  const [{ data: players }, { data: consents }] = await Promise.all([
    supabase.from("players").select("id, first_name, last_name, birth_date, status").eq("club_id", ctx.clubId).order("first_name"),
    supabase.from("consents").select("player_id, kind").eq("club_id", ctx.clubId).is("revoked_at", null),
  ]);
  const given = new Map<string, number>();
  for (const c of consents ?? []) given.set(c.player_id, (given.get(c.player_id) ?? 0) + 1);

  if (!family) {
    return (
      <section aria-labelledby="t-mis" className="scroll-mt-28">
        <SectionTitle id="t-mis">Tu trabajo</SectionTitle>
        <div className="mt-10 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href={`/club/${ctx.slug}/gestion/jugadores`}>Jugadores</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href={`/club/${ctx.slug}/gestion/grupos`}>Tus grupos</Link>
          </Button>
        </div>
      </section>
    );
  }

  const mine = (players ?? []).filter((p) => p.status !== "left");
  return (
    <section id="familia" aria-labelledby="t-familia" className="scroll-mt-28">
      <SectionTitle id="t-familia">{mine.length === 1 && ctx.roles.includes("player") && !ctx.roles.includes("guardian") ? "Tu ficha" : "Tus jugadores"}</SectionTitle>
      {mine.length === 0 ? (
        <p className="mt-8 text-lg text-muted-foreground">Todavía no tienes ningún jugador vinculado. Pide al club que te invite desde su ficha.</p>
      ) : (
        <ul className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
          {mine.map((p) => {
            const pending = 3 - (given.get(p.id) ?? 0);
            return (
              <li key={p.id}>
                <Link
                  href={`/club/${ctx.slug}/gestion/jugadores/${p.id}`}
                  className="group flex min-h-56 flex-col justify-between rounded-2xl p-7 ring-1 ring-border transition-shadow hover:ring-foreground"
                >
                  <span className="text-muted-foreground">{p.birth_date ? `${ageOn(p.birth_date)} años` : ""}</span>
                  <span>
                    <span className="display block text-5xl break-words">
                      {p.first_name} {p.last_name}
                    </span>
                    <span className="mt-4 flex items-center justify-between gap-3 text-foreground/80">
                      {pending > 0 ? `${pending === 1 ? "1 consentimiento pendiente" : `${pending} consentimientos pendientes`}` : "Consentimientos al día"}
                      <ArrowRight className="size-6 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden strokeWidth={1.5} />
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {mine.length > 0 && ctx.modules.has("training") ? (
        <div className="mt-20">
          <FamilyUpcoming ctx={ctx} />
        </div>
      ) : null}
      {mine.length > 0 && ctx.modules.has("treasury") && !can(ctx, "treasury.read.all") ? (
        <div className="mt-20">
          <FamilyPayments ctx={ctx} history={false} />
        </div>
      ) : null}
    </section>
  );
}
