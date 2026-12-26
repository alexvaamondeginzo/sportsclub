import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Check, Lock } from "lucide-react";
import { SectionTitle } from "@/components/layout/page-header";
import { cn } from "@/lib/utils";
import { FirstTimeTutorial } from "@/modules/tutorials/components/tutorial";
import { tutorialFor } from "@/modules/tutorials/chapters";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS } from "@/core/auth/roles";
import { getSessionUser, isPlatformAdmin } from "@/core/auth/session";
import { clubAssetUrl } from "@/core/branding/assets";
import { DEFAULT_BRAND } from "@/core/branding/theme";
import { createClient } from "@/core/db/server";
import { can, getTenantContext, requireTenant, type TenantContext } from "@/core/tenant/context";
import { ageOn, CONSENT_KINDS } from "@/modules/players/catalog";
import { expiryOf } from "@/modules/documents/catalog";
import { FamilyUpcoming } from "@/modules/training/components/family-upcoming";
import { FamilyPayments } from "@/modules/treasury/components/family-payments";
import { UnreadAnnouncements } from "@/modules/announcements/components/unread-announcements";
import { PREVIEW_SECTIONS, navLabel, visibleNav } from "@/modules/registry";
import { NAV_ICONS } from "@/modules/site/nav-icons";
import { HeaderCrest } from "@/modules/site/components/club-header";
import { HomeToday } from "@/modules/site/components/home-today";
import { getCoverPhoto } from "@/modules/site/public";

// A layout's title template does not apply to the page in its own segment.
export async function generateMetadata(props: PageProps<"/club/[club]/mi-zona">): Promise<Metadata> {
  const { club } = await props.params;
  const ctx = await getTenantContext(club);
  return {
    title: ctx ? { absolute: `Inicio, ${ctx.branding.displayName}` } : "Inicio",
  };
}

// «Tu club»: one card per section this person can open (the same as the menu).
const DESCRIPTIONS: Record<string, string> = {
  players: "Fichas, categorías y familias",
  groups: "Jugadores, entrenadores y horarios",
  training: "Calendario, convocatorias y asistencia",
  treasury: "Recibos, cobros y cuotas",
  comms: "Comunicados a jugadores y familias",
  bookings: "Horarios y normas para reservar",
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
      {user && !user.tutorialSeen ? <FirstTimeTutorial tutorial={tutorialFor(ctx)} /> : null}
      {/* The club's crest and its name almost edge to edge, who you are underneath. With a cover photo, the photo
          behind it all, sharp, shaded just enough to read the text, reaching up under the floating bar and fading
          into the page. */}
      <section className={cn("relative isolate", cover.url ? "on-dark bg-[#0b0b0c] text-foreground" : "studio-light")}>
        {cover.url ? (
          <div aria-hidden className="absolute inset-x-0 -top-[4.25rem] bottom-0 -z-10 overflow-hidden sm:-top-[4.75rem]">
            <Image src={cover.url} alt="" fill preload sizes="100vw" className="object-cover" />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(11_11_12/0.5)_0%,rgb(11_11_12/0.3)_30%,rgb(11_11_12/0.55)_66%,#0b0b0c_100%)]" />
          </div>
        ) : null}
        <div
          className={cn(
            "mx-auto flex max-w-[1440px] flex-col items-center px-5 pt-10 md:px-8 md:pt-16",
            cover.url ? "pb-14 [text-shadow:0_2px_24px_rgb(0_0_0/0.55)] md:pb-20" : "pb-10 md:pb-14",
          )}
        >
          <span className="site-rise block drop-shadow-[0_18px_22px_rgb(0_0_0/0.55)]">
            <HeaderCrest clubName={ctx.branding.displayName} logoUrl={clubAssetUrl(ctx.branding.logoPath)} size={128} round />
          </span>
          <h1 className="mt-8 w-full text-center text-[clamp(2.6rem,10vw,11rem)] leading-[0.86] break-words">{ctx.branding.displayName}</h1>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-3 text-center">
            <p className="text-lg">
              <span>{firstName ? `Hola, ${firstName}` : "Hola"}</span>
              <span className={cover.url ? "text-white/70" : "text-muted-foreground"}>, {ctx.roles.map((r) => ROLE_LABELS[r].toLowerCase()).join(" y ")}</span>
            </p>
            {admin ? (
              <Link href={`/club/${ctx.slug}/gestion/miembros`} className="chip">
                Invitar al equipo
              </Link>
            ) : null}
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
            <ul className="mt-8 grid grid-cols-2 gap-x-8 lg:grid-cols-4">
              {nav
                .filter((n) => n.id !== "home")
                .map((entry) => {
                  // Sections in progress: a lock and «Próximamente» for everyone but the platform admins.
                  const locked = !platformAdmin && PREVIEW_SECTIONS.has(entry.id);
                  const Icon = NAV_ICONS[entry.icon];
                  return (
                    <li key={entry.id}>
                      <Link
                        href={`/club/${ctx.slug}${entry.path}`}
                        className="site-lift flex h-full max-w-full flex-col border-t border-border pt-4 pb-8"
                      >
                        <Icon aria-hidden className="mb-3 size-7 text-muted-foreground" strokeWidth={1.5} />
                        <span className="display min-w-0 text-[clamp(1.25rem,5.2vw,2.2rem)] break-words">
                          {navLabel(entry, ctx.terms)}
                          {locked ? <Lock aria-hidden className="ml-2 inline size-[0.7em] align-baseline text-muted-foreground" strokeWidth={1.75} /> : null}
                        </span>
                        <span className="mt-1 text-sm text-muted-foreground">
                          {locked ? "Próximamente" : (DESCRIPTIONS[entry.id] ?? "")}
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
      <ol className="mt-6 grid gap-x-8 md:grid-cols-2 xl:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.label}>
            <Link
              href={`/club/${ctx.slug}${s.href}`}
              className="site-lift flex h-full items-center gap-4 border-t border-border py-4"
            >
              <span className="figure flex size-10 shrink-0 items-center justify-center rounded-full border border-border text-xl" aria-hidden>
                {s.done ? <Check className="size-5" strokeWidth={2} /> : i + 1}
              </span>
              <span className={s.done ? "flex-1 text-muted-foreground line-through" : "flex-1 font-medium"}>{s.label}</span>
              <span className="sr-only">{s.done ? "(hecho)" : "(pendiente)"}</span>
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
        <ul className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
          {mine.map((p) => {
            const pending = CONSENT_KINDS.filter((k) => !given.get(p.id)?.has(k)).length;
            return (
              <li key={p.id}>
                <Link
                  href={`/club/${ctx.slug}/gestion/jugadores/${p.id}`}
                  className="site-lift flex min-h-36 flex-col justify-between border-t border-border py-5"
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
