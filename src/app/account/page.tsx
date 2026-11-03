import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AppHeader } from "@/components/layout/app-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS, isRole } from "@/core/auth/roles";
import { requireUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { brandStyle } from "@/core/branding/theme";
import { initials } from "@/lib/text";
import { LeaveClub, PasswordForm, ProfileForm } from "@/modules/account/components/account-forms";

export const metadata: Metadata = { title: "Mi cuenta" };

export default function AccountPage(props: PageProps<"/account">) {
  return (
    <Suspense fallback={<Skeleton className="m-8 h-96" />}>
      <Account searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Account({ searchParams }: { searchParams: PageProps<"/account">["searchParams"] }) {
  const user = await requireUser("/account");
  const { left } = await searchParams;
  const supabase = await createClient();
  const { data: clubs } = await supabase.rpc("my_clubs");

  return (
    <>
      <AppHeader email={user.email} />
      <main className="mx-auto grid max-w-3xl gap-10 px-4 pt-12 pb-20 sm:px-8 sm:pt-16">
        <header>
          <h1 className="text-4xl sm:text-5xl">Mi cuenta</h1>
          <p className="mt-3 text-muted-foreground">Tus datos, tu contraseña y los clubes a los que perteneces.</p>
        </header>

        {left ? (
          <p role="status" className="rounded-lg bg-brand/10 px-4 py-3 text-sm shadow-[inset_3px_0_0_var(--brand-primary)]">
            Has salido del club.
          </p>
        ) : null}

        <section aria-labelledby="profile" className="panel grid gap-5 p-6 sm:p-8">
          <h2 id="profile" className="text-xl">
            Tus datos
          </h2>
          <ProfileForm fullName={user.fullName} email={user.email} />
        </section>

        <section aria-labelledby="password" className="panel grid gap-5 p-6 sm:p-8">
          <h2 id="password" className="text-xl">
            Contraseña
          </h2>
          <PasswordForm />
        </section>

        <section aria-labelledby="clubs" className="grid gap-4">
          <h2 id="clubs" className="text-xl">
            Tus clubes
          </h2>
          {clubs && clubs.length > 0 ? (
            <ul className="grid gap-1">
              {clubs.map((c) => (
                <li key={c.club_id} style={brandStyle({ primary: c.primary_color ?? undefined })} className="grid gap-3 rounded-lg px-4 py-4 transition-colors hover:bg-white/[0.04] sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <span className="flex min-w-0 items-center gap-3">
                    <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-fill font-display text-sm font-extrabold text-brand-fill-foreground">
                      {initials(c.display_name)}
                    </span>
                    <span className="min-w-0">
                      <Link href={`/c/${c.slug}`} className="block truncate font-medium hover:underline">
                        {c.display_name}
                      </Link>
                      <span className="block truncate text-sm text-muted-foreground">
                        {(c.roles ?? []).filter(isRole).map((r) => ROLE_LABELS[r]).join(", ")}
                      </span>
                    </span>
                  </span>
                  <LeaveClub clubId={c.club_id} clubName={c.display_name} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">No perteneces a ningún club.</p>
          )}
        </section>
      </main>
    </>
  );
}
