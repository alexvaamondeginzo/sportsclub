import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Landmark } from "lucide-react";
import { AppHeader } from "@/components/layout/app-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS, isRole } from "@/core/auth/roles";
import { platformStatus, requireUser } from "@/core/auth/session";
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

  const name = user.fullName ? `Hola, ${user.fullName.split(" ")[0]}` : "Tus clubes";
  const row = "grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-x-5 gap-y-1 border-b border-border py-6 sm:grid-cols-[3.5rem_minmax(0,1fr)_auto]";
  const crest = "display flex size-14 items-center justify-center rounded-full text-xl text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_18px_24px_-16px_#000]";

  return (
    <>
      <AppHeader email={user.email} />
      <main className="mx-auto max-w-[1440px] px-5 pt-14 pb-24 md:px-12 md:pt-20">
        <h1 className="text-center text-[clamp(3.5rem,14vw,15rem)] leading-[0.86]">{name}</h1>

        {list.length > 0 || others.length > 0 || platform ? (
          <ul className="mt-14 border-t border-border md:mt-20">
            {list.map((club) => {
              const suspended = club.club_status === "suspended";
              const roles = (club.roles ?? []).filter(isRole).map((r) => ROLE_LABELS[r].toLowerCase());
              const content = (
                <>
                  <span aria-hidden className={crest} style={{ background: "var(--brand-fill)" }}>
                    {initials(club.display_name)}
                  </span>
                  <span className="display min-w-0 text-[clamp(1.75rem,3.5vw,3rem)] break-words">{club.display_name}</span>
                  <span className="col-start-2 text-muted-foreground first-letter:uppercase sm:col-start-3 sm:text-right sm:text-lg">
                    {suspended ? "Acceso suspendido temporalmente" : roles.join(" y ")}
                  </span>
                </>
              );
              return (
                <li key={club.club_id} style={brandStyle({ primary: club.primary_color ?? undefined })}>
                  {suspended ? (
                    <div className={`${row} opacity-50`}>{content}</div>
                  ) : (
                    <Link href={`/club/${club.slug}/mi-zona`} className={`${row} transition-opacity hover:opacity-80`}>
                      {content}
                    </Link>
                  )}
                </li>
              );
            })}
            {others.map((o) => {
              const href = o.kind === "school" && o.school_id ? `/centro/${o.school_id}` : `/institucion/${o.institution_slug}`;
              return (
                <li key={href}>
                  <Link href={href} className={`${row} transition-opacity hover:opacity-80`}>
                    <span aria-hidden className={`${crest} bg-[#2a2a2e]`}>
                      <Landmark className="size-6" strokeWidth={1.5} />
                    </span>
                    <span className="display min-w-0 text-[clamp(1.75rem,3.5vw,3rem)] break-words">{o.kind === "school" ? o.school_name : o.institution_name}</span>
                    <span className="col-start-2 text-muted-foreground sm:col-start-3 sm:text-right sm:text-lg">
                      {o.kind === "school" ? `Juegos Escolares, ${o.institution_name}` : o.role === "admin" ? "Institución, administración" : "Institución, personal técnico"}
                    </span>
                  </Link>
                </li>
              );
            })}
            {platform ? (
              <li>
                <Link href="/platform" className={`${row} transition-opacity hover:opacity-80`}>
                  <span aria-hidden />
                  <span className="display min-w-0 text-[clamp(1.75rem,3.5vw,3rem)] break-words text-muted-foreground">Consola de la plataforma</span>
                  <span className="col-start-2 text-muted-foreground sm:col-start-3 sm:text-right sm:text-lg">Dar de alta clubes y sus módulos</span>
                </Link>
              </li>
            ) : null}
          </ul>
        ) : (
          <p className="mx-auto mt-10 max-w-xl text-center text-lg text-muted-foreground">
            Todavía no perteneces a ningún club. Para entrar en uno, pide a su administrador que te envíe una invitación y abre el enlace desde esta
            misma cuenta.
          </p>
        )}

        <div className="mt-10 flex justify-between gap-6 text-sm text-muted-foreground">
          <span>{list.length > 0 || others.length > 0 ? "Elige dónde quieres entrar" : null}</span>
          <span>by avg</span>
        </div>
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
        <Skeleton className="h-24 w-full" />
      </div>
    </main>
  );
}
