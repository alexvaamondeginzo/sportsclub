import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Check, Lock } from "lucide-react";
import { SectionTitle } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS } from "@/core/auth/roles";
import { getSessionUser, isPlatformAdmin } from "@/core/auth/session";
import { DEFAULT_BRAND } from "@/core/branding/theme";
import { createClient } from "@/core/db/server";
import { can, getTenantContext, requireTenant, type TenantContext } from "@/core/tenant/context";
import { ageOn, CONSENT_KINDS } from "@/modules/players/catalog";
import { expiryOf } from "@/modules/documents/catalog";
import { FamilyUpcoming } from "@/modules/training/components/family-upcoming";
import { FamilyPayments } from "@/modules/treasury/components/family-payments";
import { UnreadAnnouncements } from "@/modules/announcements/components/unread-announcements";
import { PREVIEW_SECTIONS, navLabel, visibleNav } from "@/modules/registry";
import { BrandArt } from "@/modules/site/components/brand-art";
import { HomeToday } from "@/modules/site/components/home-today";
import { getCoverPhoto } from "@/modules/site/public";

// A layout's title template does not apply to the page in its own segment.
export async function generateMetadata(props: PageProps<"/club/[club]/mi-zona">): Promise<Metadata> {
  const { club } = await props.params;
  const ctx = await getTenantContext(club);
  return {
    title: ctx ? { absolute: `Inicio · ${ctx.branding.displayName}` } : "Inicio",
  };
}

// «Tu club»: one card per section this person can open (the same as the menu).
const DESCRIPTIONS: Record<string, string> = {
  players: "Fichas, categorías y familias",
  groups: "Grupos, entrenadores y horarios",
  training: "Calendario, convocatorias y asistencia",
  treasury: "Recibos, cobros y cuotas",
  comms: "Comunicados a grupos y familias",
  bookings: "Pistas, horarios y normas del club",
  tournaments: "Inscripciones, cuadros y resultados",
  competitions: "Convocatorias, resultados, estadísticas y marcas",
  fantasy: "Tu liga fantasy contra los jugadores de otros clubes",
  stickers: "Tu álbum de cromos y el sobre de cada semana",
  members: "Accesos, roles y permisos",
  settings: "Nombre, colores y logo",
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
  const [user, cover, platformAdmin] = await Promise.all([getSessionUser(), getCoverPhoto(ctx.clubId), isPlatformAdmin()]);
  const firstName = user?.fullName.split(" ")[0];
  const admin = can(ctx, "members.manage");
  const nav = visibleNav(ctx);
  const staff = nav.some((n) => n.path.startsWith("/gestion")) || can(ctx, "treasury.read.all");

  return (
    <>
      {/* The club's cover photo, or the brand colour. */}
      <section className="site-stage relative isolate overflow-hidden">
        {cover.url ? (
          <Image src={cover.url} alt="" fill preload sizes="100vw" className="-z-20 object-cover" />
        ) : (
          <BrandArt className="-z-20" />
        )}
        <div aria-hidden className="site-shade absolute inset-0 -z-10" />
        <div className="mx-auto max-w-[1240px] px-5 pt-10 pb-9 md:px-8 md:pt-20 md:pb-16">
          <p className="flex items-center gap-3 text-[0.82rem] font-semibold tracking-[0.22em] text-white/90 uppercase">
            <span aria-hidden className="h-[3px] w-10 rounded-full bg-[var(--site-brand-light)]" />
            {firstName ? `Hola, ${firstName}` : "Hola"}
          </p>
          <h1 className="mt-4 max-w-5xl text-[clamp(2.6rem,7vw,6rem)] leading-[0.86] break-words text-white">{ctx.branding.displayName}</h1>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4">
            {admin ? (
              <Link
                href={`/club/${ctx.slug}/gestion/miembros`}
                className="inline-flex min-h-12 items-center rounded-full bg-primary px-6 font-semibold text-primary-foreground transition hover:bg-primary/85"
              >
                Invitar al equipo
              </Link>
            ) : null}
            <p className="text-lg text-white/85">{ctx.roles.map((r) => ROLE_LABELS[r]).join(" · ")}</p>
          </div>
        </div>
      </section>

      <div className="mx-auto grid w-full max-w-[1240px] grid-cols-[minmax(0,1fr)] gap-16 px-5 py-10 md:gap-24 md:px-8 md:py-16">
        <HomeToday ctx={ctx} />
        {ctx.modules.has("comms") ? <UnreadAnnouncements ctx={ctx} /> : null}
        {admin ? <SetupSteps ctx={ctx} /> : null}
        {admin ? null : <MemberOverview ctx={ctx} />}

        {staff ? (
          <section id="modulos" aria-labelledby="t-modulos" className="scroll-mt-28">
            <SectionTitle id="t-modulos">Tu club</SectionTitle>
            <ul className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {nav
                .filter((n) => n.id !== "home")
                .map((entry, i) => {
                  // The first card in the club's colour, the rest as white cards.
                  const lead = i === 0;
                  // Sections in progress: a lock and «Próximamente» for everyone but the platform admins.
                  const locked = !platformAdmin && PREVIEW_SECTIONS.has(entry.id);
                  return (
                    <li key={entry.id}>
                      <Link
                        href={`/club/${ctx.slug}${entry.path}`}
                        className={`group site-lift relative isolate flex h-full min-h-32 max-w-full flex-col justify-end overflow-hidden rounded-[1.1rem] p-5 ${lead ? "" : "site-card"}`}
                        style={
                          lead
                            ? {
                                background: "linear-gradient(150deg, var(--site-brand), var(--site-brand-deep))",
                              }
                            : undefined
                        }
                      >
                        <span className={`display min-w-0 text-[clamp(1.6rem,3vw,2.2rem)] break-words ${lead ? "text-white" : ""}`}>
                          {navLabel(entry, ctx.terms)}
                          {locked ? <Lock aria-hidden className="ml-2 inline size-[0.7em] align-baseline text-muted-foreground" strokeWidth={1.75} /> : null}
                        </span>
                        <span className={`mt-1 flex items-end justify-between gap-2 text-sm ${lead ? "text-white/85" : "text-muted-foreground"}`}>
                          {locked ? "Próximamente" : (DESCRIPTIONS[entry.id] ?? "")}
                          <ArrowRight aria-hidden className="size-5 shrink-0 transition-transform group-hover:translate-x-1" strokeWidth={1.5} />
                        </span>
                      </Link>
                    </li>
                  );
                })}
            </ul>
          </section>
        ) : null}
      </div>
    </>
  );
}

/** Admins: the first steps of a new club, until they are all done. */
async function SetupSteps({ ctx }: { ctx: TenantContext }) {
  const supabase = await createClient();
  const [{ data: members }, { count: playerCount }] = await Promise.all([
    supabase.rpc("club_member_list", { p_club: ctx.clubId }),
    ctx.modules.has("players")
      ? supabase.from("players").select("id", { count: "exact", head: true }).eq("club_id", ctx.clubId).eq("status", "active")
      : Promise.resolve({ count: null }),
  ]);
  const staff = new Set(
    (members ?? []).filter((m) => m.status === "active" && ["admin", "coach"].includes(m.role)).map((m) => m.user_id),
  ).size;
  const steps = [
    {
      done: ctx.sport !== null,
      label: "Elige el deporte del club",
      href: "/gestion/ajustes",
    },
    {
      done: ctx.branding.primaryColor !== DEFAULT_BRAND.primary,
      label: "Pon los colores y el logo de tu club",
      href: "/gestion/ajustes",
    },
    {
      done: staff > 1,
      label: "Invita a tus entrenadores",
      href: "/gestion/miembros",
    },
    ...(ctx.modules.has("players")
      ? [
          {
            done: (playerCount ?? 0) > 0,
            label: "Da de alta o importa a tus jugadores",
            href: "/gestion/jugadores",
          },
        ]
      : []),
  ];
  const done = steps.filter((s) => s.done).length;
  if (done === steps.length) return null;

  return (
    <section id="primeros-pasos" aria-labelledby="t-pasos" className="scroll-mt-28">
      <SectionTitle
        id="t-pasos"
        action={
          <span className="text-muted-foreground">
            {done} de {steps.length}
          </span>
        }
      >
        Primeros pasos
      </SectionTitle>
      <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className="h-full rounded-full bg-foreground" style={{ width: `${(done / steps.length) * 100}%` }} />
      </div>
      <ol className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.label}>
            <Link
              href={`/club/${ctx.slug}${s.href}`}
              className={`group site-card site-lift flex h-full items-center gap-4 rounded-[1.1rem] p-5`}
            >
              <span className="figure flex size-10 shrink-0 items-center justify-center rounded-full border border-border text-xl" aria-hidden>
                {s.done ? <Check className="size-5" strokeWidth={2} /> : i + 1}
              </span>
              <span className={s.done ? "flex-1 text-muted-foreground line-through" : "flex-1 font-medium"}>{s.label}</span>
              <span className="sr-only">{s.done ? "(hecho)" : "(pendiente)"}</span>
              <ArrowRight className="size-5 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden strokeWidth={1.5} />
            </Link>
          </li>
        ))}
      </ol>
    </section>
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
  const today = new Date().toISOString().slice(0, 10);
  const [{ data: players }, { data: consents }, { data: docs }] = await Promise.all([
    supabase.from("players").select("id, first_name, last_name, birth_date, status").eq("club_id", ctx.clubId).order("first_name"),
    supabase.from("consents").select("player_id, kind").eq("club_id", ctx.clubId).is("revoked_at", null),
    supabase.from("club_documents").select("player_id, expires_on").eq("club_id", ctx.clubId).eq("owner", "player").not("expires_on", "is", null),
  ]);
  const given = new Map<string, Set<string>>();
  for (const c of consents ?? []) given.set(c.player_id, (given.get(c.player_id) ?? new Set()).add(c.kind));
  const expiring = new Set((docs ?? []).filter((d) => d.player_id && expiryOf(d.expires_on, today) !== "ok").map((d) => d.player_id!));

  if (!family) return null;

  const mine = (players ?? []).filter((p) => p.status !== "left");
  return (
    <section id="familia" aria-labelledby="t-familia" className="scroll-mt-28">
      <SectionTitle id="t-familia">
        {mine.length === 1 && ctx.roles.includes("player") && !ctx.roles.includes("guardian") ? "Tu ficha" : "Tus jugadores"}
      </SectionTitle>
      {mine.length === 0 ? (
        <p className="mt-8 text-lg text-muted-foreground">Todavía no tienes ningún jugador vinculado. Pide al club que te invite desde su ficha.</p>
      ) : (
        <ul className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {mine.map((p) => {
            const pending = CONSENT_KINDS.filter((k) => !given.get(p.id)?.has(k)).length;
            return (
              <li key={p.id}>
                <Link
                  href={`/club/${ctx.slug}/gestion/jugadores/${p.id}`}
                  className="group site-card site-lift flex min-h-36 flex-col justify-between rounded-[1.1rem] p-5"
                >
                  <span className="text-muted-foreground">{p.birth_date ? `${ageOn(p.birth_date)} años` : ""}</span>
                  <span>
                    <span className="display block text-3xl break-words">
                      {p.first_name} {p.last_name}
                    </span>
                    <span className="mt-3 flex items-center justify-between gap-3 text-sm text-muted-foreground">
                      {expiring.has(p.id)
                        ? "Hay un documento caducado o a punto de caducar"
                        : pending > 0
                          ? `${pending === 1 ? "1 consentimiento pendiente" : `${pending} consentimientos pendientes`}`
                          : "Consentimientos al día"}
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
        <div className="mt-16">
          <FamilyUpcoming ctx={ctx} />
        </div>
      ) : null}
      {mine.length > 0 && ctx.modules.has("treasury") && !can(ctx, "treasury.read.all") ? (
        <div className="mt-16">
          <FamilyPayments ctx={ctx} history={false} />
        </div>
      ) : null}
    </section>
  );
}
