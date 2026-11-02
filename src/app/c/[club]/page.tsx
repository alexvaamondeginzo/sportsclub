import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, CircleCheck } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS } from "@/core/auth/roles";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { can, requireTenant, type TenantContext } from "@/core/tenant/context";

export const metadata: Metadata = { title: "Inicio" };

const MODULE_LABELS: Record<string, string> = {
  players: "Jugadores",
  coaches: "Entrenadores",
  training: "Entrenamientos y asistencia",
  treasury: "Tesorería",
  comms: "Avisos",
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

  return (
    <div className="grid gap-10">
      <header className="border-b pb-6">
        <p className="text-sm text-muted-foreground">{ctx.roles.map((r) => ROLE_LABELS[r]).join(" · ")}</p>
        <h1 className="mt-1 text-3xl font-semibold">{firstName ? `Hola, ${firstName}` : ctx.branding.displayName}</h1>
      </header>

      {can(ctx, "members.manage") ? <AdminOverview ctx={ctx} /> : <MemberOverview ctx={ctx} />}

      <section aria-labelledby="modules" className="grid gap-3">
        <h2 id="modules" className="text-lg font-semibold">
          Módulos del club
        </h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {[...ctx.modules].map((m) => (
            <li key={m} className="flex items-center gap-2 text-sm">
              <CircleCheck className="size-4 text-brand" aria-hidden />
              {MODULE_LABELS[m] ?? m}
              <span className="text-muted-foreground">· en preparación</span>
            </li>
          ))}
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
      <section aria-label="Resumen" className="grid grid-cols-2 gap-6 sm:grid-cols-3">
        <Stat value={people} label={people === 1 ? "persona con acceso" : "personas con acceso"} />
        <Stat value={staff} label="del equipo técnico" />
        <Stat value={pending ?? 0} label={pending === 1 ? "invitación pendiente" : "invitaciones pendientes"} />
      </section>
      <section aria-labelledby="start" className="grid gap-3">
        <h2 id="start" className="text-lg font-semibold">
          Primeros pasos
        </h2>
        <ol className="divide-y rounded-md border bg-card">
          {steps.map((s, i) => (
            <li key={s.href}>
              <Link
                href={`/c/${ctx.slug}${s.href}`}
                className="flex items-center gap-3 px-4 py-3 outline-none hover:bg-accent/50 focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <span
                  className={
                    s.done
                      ? "flex size-6 items-center justify-center rounded-full bg-brand text-xs text-brand-foreground"
                      : "flex size-6 items-center justify-center rounded-full border text-xs"
                  }
                  aria-hidden
                >
                  {s.done ? "✓" : i + 1}
                </span>
                <span className={s.done ? "flex-1 text-muted-foreground line-through" : "flex-1"}>{s.label}</span>
                <span className="sr-only">{s.done ? "(hecho)" : "(pendiente)"}</span>
                <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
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
    <section className="max-w-prose text-muted-foreground">
      <p>
        Ya formas parte de {ctx.branding.displayName}. Aquí verás tus entrenamientos, tu asistencia y tus cuotas en
        cuanto el club active esas secciones.
      </p>
    </section>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <p className="figure text-5xl text-brand">{value}</p>
      <p className="mt-1 text-sm text-muted-foreground">{label}</p>
    </div>
  );
}
