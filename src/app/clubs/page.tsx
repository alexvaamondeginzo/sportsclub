import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowRight, Landmark, ShieldCheck } from "lucide-react";
import { CourtLines } from "@/components/brand/court-lines";
import { AppHeader } from "@/components/layout/app-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS, isRole } from "@/core/auth/roles";
import { platformStatus, requireUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { brandStyle } from "@/core/branding/theme";

export const metadata: Metadata = { title: "Tus clubes" };

export default function ClubsPage() {
  return (
    <Suspense fallback={<PickerSkeleton />}>
      <ClubPicker />
    </Suspense>
  );
}

async function ClubPicker() {
  const user = await requireUser("/clubs");
  const supabase = await createClient();
  const [{ data: clubs }, platform, { data: places }] = await Promise.all([supabase.rpc("my_clubs"), platformStatus().then((s) => s !== "none"), supabase.rpc("my_institution_places")]);
  const others = places ?? [];
  const list = clubs ?? [];
  const open = list.filter((c) => c.club_status !== "suspended");

  // One club and nothing else to choose: go straight in.
  if (open.length === 1 && list.length === 1 && !platform && others.length === 0) redirect(`/club/${open[0].slug}/mi-zona`);
  // Only an institution or a school account: straight there.
  if (list.length === 0 && !platform && others.length === 1) {
    const only = others[0];
    redirect(only.kind === "school" && only.school_id ? `/centro/${only.school_id}` : `/institucion/${only.institution_slug}`);
  }

  return (
    <>
      <AppHeader email={user.email} />
      <main className="mx-auto max-w-[1400px] px-5 pt-14 pb-24 md:px-12 md:pt-24">
        <h1 className="text-[clamp(4rem,12vw,10rem)]">{user.fullName ? `Hola, ${user.fullName.split(" ")[0]}` : "Tus clubes"}</h1>
        <p className="mt-6 max-w-xl text-xl text-muted-foreground">
          {list.length > 0 || others.length > 0 ? "Elige dónde quieres entrar." : "Todavía no perteneces a ningún club."}
        </p>

        {list.length > 0 ? (
          <ul className="mt-14 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((club) => {
              const suspended = club.club_status === "suspended";
              const roles = (club.roles ?? []).filter(isRole).map((r) => ROLE_LABELS[r]);
              const content = (
                <>
                  <span
                    aria-hidden
                    className="absolute inset-0 -z-10 transition-transform duration-500 group-hover:scale-[1.03]"
                    style={{ background: "radial-gradient(120% 120% at 100% 0%, color-mix(in srgb, var(--brand-fill) 75%, #000), #000 72%)" }}
                  />
                  <span className="display min-w-0 text-[clamp(2.25rem,4vw,3.25rem)] break-words">{club.display_name}</span>
                  <span className="mt-3 flex items-center justify-between gap-3 text-white/80">
                    {suspended ? "Acceso suspendido temporalmente" : roles.join(" · ")}
                    {suspended ? null : (
                      <ArrowRight className="size-6 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden strokeWidth={1.5} />
                    )}
                  </span>
                </>
              );
              const tile =
                "group relative isolate flex aspect-[4/3] max-w-full flex-col justify-end overflow-hidden rounded-2xl p-7 ring-1 ring-white/15";
              return (
                <li key={club.club_id} style={brandStyle({ primary: club.primary_color ?? undefined })}>
                  {suspended ? (
                    <div className={`${tile} opacity-50`}>{content}</div>
                  ) : (
                    <Link href={`/club/${club.slug}/mi-zona`} className={`${tile} transition-shadow hover:ring-white`}>
                      {content}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        ) : others.length > 0 ? null : (
          <p className="mt-4 max-w-xl text-lg text-white/80">
            Para entrar en un club, pide a su administrador que te envíe una invitación y abre el enlace desde esta misma
            cuenta.
          </p>
        )}

        {others.length > 0 ? (
          <ul className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((o) => {
              const href = o.kind === "school" && o.school_id ? `/centro/${o.school_id}` : `/institucion/${o.institution_slug}`;
              return (
                <li key={href}>
                  <Link
                    href={href}
                    className="group relative isolate flex aspect-[4/3] max-w-full flex-col justify-end overflow-hidden rounded-2xl p-7 ring-1 ring-white/15 transition-shadow hover:ring-white"
                  >
                    <span aria-hidden className="absolute inset-0 -z-10" style={{ background: "radial-gradient(120% 120% at 100% 0%, #2a2a2e, #000 72%)" }} />
                    <Landmark className="mb-auto size-10" aria-hidden strokeWidth={1} />
                    <span className="display min-w-0 text-[clamp(2rem,3.5vw,3rem)] break-words">{o.kind === "school" ? o.school_name : o.institution_name}</span>
                    <span className="mt-3 flex items-center justify-between gap-3 text-white/80">
                      {o.kind === "school" ? `Juegos Escolares · ${o.institution_name}` : o.role === "admin" ? "Institución · administración" : "Institución · personal técnico"}
                      <ArrowRight className="size-6 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden strokeWidth={1.5} />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : null}

        {platform ? (
          <Link
            href="/platform"
            className="group relative isolate mt-16 flex min-h-72 flex-col justify-between overflow-hidden rounded-2xl p-8 ring-1 ring-white/15 transition-shadow hover:ring-white md:min-h-80 md:p-12"
          >
            <span aria-hidden className="absolute inset-0 -z-10" style={{ background: "radial-gradient(120% 140% at 100% 0%, #1f1f1f, #000 65%)" }} />
            <CourtLines className="absolute top-1/2 -right-10 -z-10 h-[150%] w-[65%] -translate-y-1/2 text-white/[0.07]" />
            <ShieldCheck className="size-12" aria-hidden strokeWidth={1} />
            <span className="flex flex-wrap items-end justify-between gap-6">
              <span>
                <span className="display block text-[clamp(2.75rem,6vw,5rem)]">Consola de la plataforma</span>
                <span className="mt-3 block text-lg text-white/75">Dar de alta clubes y gestionar sus módulos</span>
              </span>
              <span className="flex size-14 items-center justify-center rounded-full border border-white/80 transition-colors group-hover:bg-white group-hover:text-black">
                <ArrowRight className="size-5" aria-hidden strokeWidth={1.5} />
              </span>
            </span>
          </Link>
        ) : null}
      </main>
    </>
  );
}

function PickerSkeleton() {
  return (
    <main className="mx-auto max-w-[1400px] px-5 pt-24 md:px-12" aria-busy="true">
      <Skeleton className="h-20 w-96 max-w-full" />
      <Skeleton className="mt-4 h-4 w-72" />
      <div className="mt-8 grid gap-3">
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    </main>
  );
}
