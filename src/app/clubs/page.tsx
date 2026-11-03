import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowRight, ChevronRight, ShieldCheck } from "lucide-react";
import { CourtLines } from "@/components/brand/court-lines";
import { AppHeader } from "@/components/layout/app-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS, isRole } from "@/core/auth/roles";
import { isPlatformAdmin, requireUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { brandStyle } from "@/core/branding/theme";
import { initials } from "@/lib/text";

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
  const [{ data: clubs }, platform] = await Promise.all([supabase.rpc("my_clubs"), isPlatformAdmin()]);
  const list = clubs ?? [];
  const open = list.filter((c) => c.club_status !== "suspended");

  // One club and nothing else to choose: go straight in.
  if (open.length === 1 && list.length === 1 && !platform) redirect(`/c/${open[0].slug}`);

  return (
    <>
      <AppHeader email={user.email} />
      <main className="mx-auto max-w-6xl px-4 pt-14 pb-20 sm:px-8 sm:pt-20">
        <h1 className="display text-[clamp(3rem,9vw,6.5rem)]">
          {user.fullName ? `Hola, ${user.fullName.split(" ")[0]}` : "Tus clubes"}
        </h1>
        <p className="mt-5 max-w-xl text-lg text-muted-foreground">
          {list.length > 0 ? "Elige el club en el que quieres entrar." : "Todavía no perteneces a ningún club."}
        </p>

        {list.length > 0 ? (
          <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((club) => {
              const suspended = club.club_status === "suspended";
              const roles = (club.roles ?? []).filter(isRole).map((r) => ROLE_LABELS[r]);
              const content = (
                <>
                  <div
                    aria-hidden
                    className="absolute -top-20 -right-20 size-48 rounded-full opacity-70 blur-3xl"
                    style={{ background: "color-mix(in srgb, var(--brand-primary) 30%, transparent)" }}
                  />
                  <span
                    aria-hidden
                    className="flex size-12 items-center justify-center rounded-xl bg-brand-fill font-display font-extrabold text-brand-fill-foreground"
                  >
                    {initials(club.display_name)}
                  </span>
                  <span className="mt-8 block font-display text-xl font-bold uppercase">{club.display_name}</span>
                  <span className="mt-1 flex items-center justify-between gap-3 text-sm text-muted-foreground">
                    {suspended ? "Acceso suspendido temporalmente" : roles.join(" · ")}
                    {suspended ? null : (
                      <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                    )}
                  </span>
                </>
              );
              const tile = "panel group relative block overflow-hidden p-6";
              return (
                <li key={club.club_id} style={brandStyle({ primary: club.primary_color ?? undefined })}>
                  {suspended ? (
                    <div className={`${tile} opacity-50`}>{content}</div>
                  ) : (
                    <Link
                      href={`/c/${club.slug}`}
                      className={`${tile} outline-none transition-colors hover:bg-[#202020] focus-visible:ring-[3px] focus-visible:ring-ring/60`}
                    >
                      {content}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-4 max-w-xl text-muted-foreground">
            Para entrar en un club, pide a su administrador que te envíe una invitación y abre el enlace desde esta
            misma cuenta.
          </p>
        )}

        {platform ? (
          <Link
            href="/platform"
            className="group relative isolate mt-12 flex min-h-56 flex-col justify-end overflow-hidden rounded-2xl bg-[#0b0b0b] p-6 shadow-[inset_0_0_0_1px_rgb(255_255_255_/_0.07),0_30px_60px_-30px_rgb(0_0_0)] outline-none transition-shadow hover:shadow-[inset_0_0_0_1px_rgb(255_255_255_/_0.14),0_30px_60px_-30px_rgb(0_0_0)] focus-visible:ring-[3px] focus-visible:ring-ring/60 sm:min-h-64 sm:p-10"
          >
            <div
              aria-hidden
              className="absolute inset-0 -z-10"
              style={{
                background:
                  "linear-gradient(115deg, #1f1f1f 0%, #121212 45%, transparent 100%), radial-gradient(80% 140% at 100% 0%, color-mix(in srgb, var(--brand-primary) 35%, transparent), transparent 70%)",
              }}
            />
            <CourtLines className="absolute top-1/2 -right-16 -z-10 h-[140%] w-[70%] -translate-y-1/2 text-white/[0.06]" />
            <span className="absolute top-6 left-6 flex size-14 items-center justify-center rounded-2xl bg-brand/15 sm:top-10 sm:left-10 sm:size-16">
              <ShieldCheck className="size-7 text-brand sm:size-8" aria-hidden />
            </span>
            <span className="flex flex-wrap items-end justify-between gap-6">
              <span>
                <span className="block font-display text-3xl font-extrabold uppercase sm:text-4xl">Consola de la plataforma</span>
                <span className="mt-2 block text-muted-foreground">Dar de alta clubes y gestionar sus módulos</span>
              </span>
              <span className="flex size-12 items-center justify-center rounded-full bg-white/[0.08] transition-colors group-hover:bg-brand-fill group-hover:text-brand-fill-foreground">
                <ArrowRight className="size-5" aria-hidden />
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
    <main className="mx-auto max-w-6xl px-4 pt-20 sm:px-8" aria-busy="true">
      <Skeleton className="h-20 w-96 max-w-full" />
      <Skeleton className="mt-4 h-4 w-72" />
      <div className="mt-8 grid gap-3">
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    </main>
  );
}
