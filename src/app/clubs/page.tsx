import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ChevronRight, ShieldCheck } from "lucide-react";
import { AppHeader } from "@/components/layout/app-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS, isRole } from "@/core/auth/roles";
import { isPlatformAdmin, requireUser } from "@/core/auth/session";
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
  const [{ data: clubs }, platform] = await Promise.all([supabase.rpc("my_clubs"), isPlatformAdmin()]);
  const list = clubs ?? [];
  const open = list.filter((c) => c.club_status !== "suspended");

  // One club and nothing else to choose: go straight in.
  if (open.length === 1 && list.length === 1 && !platform) redirect(`/c/${open[0].slug}`);

  return (
    <>
      <AppHeader email={user.email} />
      <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <h1 className="text-2xl font-semibold">{user.fullName ? `Hola, ${user.fullName.split(" ")[0]}` : "Tus clubes"}</h1>
        <p className="mt-2 text-muted-foreground">
          {list.length > 0 ? "Elige el club en el que quieres entrar." : "Todavía no perteneces a ningún club."}
        </p>

        {list.length > 0 ? (
          <ul className="mt-8 divide-y border-y">
            {list.map((club) => {
              const suspended = club.club_status === "suspended";
              const roles = (club.roles ?? []).filter(isRole).map((r) => ROLE_LABELS[r]);
              const content = (
                <>
                  <span
                    aria-hidden
                    style={brandStyle({ primary: club.primary_color ?? undefined })}
                    className="size-9 shrink-0 rounded-md bg-brand"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{club.display_name}</span>
                    <span className="block text-sm text-muted-foreground">
                      {suspended ? "Acceso suspendido temporalmente" : roles.join(" · ")}
                    </span>
                  </span>
                  {suspended ? null : <ChevronRight className="size-4 text-muted-foreground" aria-hidden />}
                </>
              );
              return (
                <li key={club.club_id}>
                  {suspended ? (
                    <div className="flex items-center gap-3 py-3 opacity-60">{content}</div>
                  ) : (
                    <Link
                      href={`/c/${club.slug}`}
                      className="flex items-center gap-3 rounded-sm py-3 outline-none hover:bg-accent/50 focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      {content}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-8 text-sm text-muted-foreground">
            Para entrar en un club, pide a su administrador que te envíe una invitación y abre el enlace desde esta
            misma cuenta.
          </p>
        )}

        {platform ? (
          <Link
            href="/platform"
            className="mt-10 flex items-center gap-3 rounded-md border bg-card px-4 py-3 outline-none hover:bg-accent/50 focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <ShieldCheck className="size-5 text-brand" aria-hidden />
            <span className="flex-1">
              <span className="block font-medium">Consola de la plataforma</span>
              <span className="block text-sm text-muted-foreground">Dar de alta clubes y gestionar sus módulos</span>
            </span>
            <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
          </Link>
        ) : null}
      </main>
    </>
  );
}

function PickerSkeleton() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6" aria-busy="true">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="mt-4 h-4 w-72" />
      <div className="mt-8 grid gap-3">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    </main>
  );
}
