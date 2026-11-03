import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, CalendarDays, Check, Megaphone, UserCog, Users, Wallet } from "lucide-react";
import { CourtLines } from "@/components/brand/court-lines";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS } from "@/core/auth/roles";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { can, requireTenant, type TenantContext } from "@/core/tenant/context";

export const metadata: Metadata = { title: "Inicio" };

const MODULES: Record<string, { label: string; description: string; icon: typeof Users }> = {
  players: { label: "Jugadores", description: "Fichas, categorías y familias", icon: Users },
  coaches: { label: "Entrenadores", description: "Equipo técnico, grupos y horas", icon: UserCog },
  training: { label: "Entrenamientos", description: "Calendario, convocatorias y asistencia", icon: CalendarDays },
  treasury: { label: "Tesorería", description: "Cuotas, cobros y pagos", icon: Wallet },
  comms: { label: "Avisos", description: "Comunicados a grupos y familias", icon: Megaphone },
};

export default function ClubHome(props: PageProps<"/c/[club]">) {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <Home params={props.params} />
    </Suspense>
  );
}

async function Home({ params }: { params: PageProps<"/c/[club]">["params"] }) {
  const { club } = await params;
  const ctx = await requireTenant(club);
  const user = await getSessionUser();
  const firstName = user?.fullName.split(" ")[0];

  const roleLabel = ctx.roles.map((r) => ROLE_LABELS[r]).join(" · ");

  return (
    <div className="grid gap-12">
      <section className="relative isolate overflow-hidden rounded-2xl bg-black px-6 pt-24 pb-8 shadow-[inset_0_0_0_1px_rgb(255_255_255_/_0.06)] sm:px-10 sm:pt-32 sm:pb-10">
        <div
          aria-hidden
          className="absolute inset-0 -z-10"
          style={{
            background:
              "radial-gradient(90% 120% at 0% 0%, color-mix(in srgb, var(--brand-secondary) 55%, transparent), transparent 65%), radial-gradient(70% 110% at 100% 100%, color-mix(in srgb, var(--brand-primary) 32%, transparent), transparent 70%)",
          }}
        />
        <CourtLines className="absolute top-1/2 -right-24 -z-10 h-[150%] w-[85%] -translate-y-1/2 text-white/[0.07]" />
        <p className="text-lg font-medium text-foreground/90">{firstName ? `Hola, ${firstName}` : "Hola"}</p>
        <h1 className="display mt-3 max-w-4xl text-[clamp(2.75rem,8vw,6rem)]">{ctx.branding.displayName}</h1>
        <div className="mt-6 flex items-center gap-4">
          <span aria-hidden className="h-1 w-16 rounded-full bg-brand" />
          <span className="text-sm text-muted-foreground">{roleLabel}</span>
        </div>
      </section>

      {can(ctx, "members.manage") ? <AdminOverview ctx={ctx} /> : <MemberOverview ctx={ctx} />}

      <section aria-labelledby="modules" className="grid gap-5">
        <h2 id="modules" className="text-xl">
          Módulos del club
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[...ctx.modules].map((m) => {
            const mod = MODULES[m];
            const Icon = mod?.icon ?? Users;
            return (
              <li key={m} className="panel relative overflow-hidden p-5">
                <div
                  aria-hidden
                  className="absolute -top-16 -right-16 size-40 rounded-full opacity-60 blur-3xl"
                  style={{ background: "color-mix(in srgb, var(--brand-primary) 22%, transparent)" }}
                />
                <Icon className="size-6 text-brand" aria-hidden />
                <p className="mt-6 font-display text-lg font-bold">{mod?.label ?? m}</p>
                <p className="mt-1 text-sm text-muted-foreground">{mod?.description}</p>
                <p className="mt-4 inline-flex rounded-full bg-white/[0.06] px-2.5 py-0.5 text-xs text-muted-foreground">
                  En preparación
                </p>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

async function AdminOverview({ ctx }: { ctx: TenantContext }) {
  const supabase = await createClient();
  const [{ data: members }, { count: pending }] = await Promise.all([
    supabase.rpc("club_member_list", { p_club: ctx.clubId }),
    supabase
      .from("invitations")
      .select("id", { count: "exact", head: true })
      .eq("club_id", ctx.clubId)
      .is("accepted_at", null)
      .is("revoked_at", null)
      .gt("expires_at", new Date().toISOString()),
  ]);
  const people = new Set((members ?? []).map((m) => m.user_id)).size;
  const staff = new Set((members ?? []).filter((m) => ["admin", "coach", "assistant"].includes(m.role)).map((m) => m.user_id)).size;

  const steps = [
    { done: ctx.branding.primaryColor !== "#0f6e5c", label: "Pon los colores y el nombre de tu club", href: "/settings" },
    { done: staff > 1, label: "Invita a tus entrenadores", href: "/members" },
  ];

  return (
    <>
      <section aria-label="Resumen" className="grid gap-3 sm:grid-cols-3">
        <Stat value={people} label={people === 1 ? "persona con acceso" : "personas con acceso"} />
        <Stat value={staff} label="del equipo técnico" />
        <Stat value={pending ?? 0} label={pending === 1 ? "invitación pendiente" : "invitaciones pendientes"} />
      </section>
      <section aria-labelledby="start" className="grid gap-5">
        <h2 id="start" className="text-xl">
          Primeros pasos
        </h2>
        <ol className="panel grid gap-1 p-2">
          {steps.map((s, i) => (
            <li key={s.href}>
              <Link
                href={`/c/${ctx.slug}${s.href}`}
                className="group flex items-center gap-4 rounded-lg px-4 py-4 outline-none transition-colors hover:bg-white/[0.05] focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <span
                  className={
                    s.done
                      ? "flex size-8 items-center justify-center rounded-full bg-brand-fill text-brand-fill-foreground"
                      : "flex size-8 items-center justify-center rounded-full bg-white/[0.06] font-display text-sm font-bold"
                  }
                  aria-hidden
                >
                  {s.done ? <Check className="size-4" strokeWidth={3} /> : i + 1}
                </span>
                <span className={s.done ? "flex-1 text-muted-foreground line-through decoration-white/30" : "flex-1 font-medium"}>
                  {s.label}
                </span>
                <span className="sr-only">{s.done ? "(hecho)" : "(pendiente)"}</span>
                <ArrowRight
                  className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                  aria-hidden
                />
              </Link>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

function MemberOverview({ ctx }: { ctx: TenantContext }) {
  return (
    <section className="panel max-w-2xl p-6 text-muted-foreground">
      <p>
        Ya formas parte de {ctx.branding.displayName}. Aquí verás tus entrenamientos, tu asistencia y tus cuotas en
        cuanto el club active esas secciones.
      </p>
    </section>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="panel p-6">
      <p className="figure text-6xl">{value}</p>
      <p className="mt-3 text-sm text-muted-foreground">{label}</p>
    </div>
  );
}
