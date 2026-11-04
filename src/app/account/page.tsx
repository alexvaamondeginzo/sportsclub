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
      <main className="mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] gap-20 px-5 pt-14 pb-24 md:px-12 md:pt-20">
        <header>
          <h1 className="text-[clamp(3.25rem,8vw,7rem)]">Mi cuenta</h1>
          <p className="mt-5 max-w-2xl text-lg text-muted-foreground">Tus datos, tu contraseña y los clubes a los que perteneces.</p>
        </header>

        {left ? (
          <p role="status" className="px-4 py-3 shadow-[inset_2px_0_0_#fff]">
            Has salido del club.
          </p>
        ) : null}

        <section aria-labelledby="profile" className="grid max-w-2xl gap-8">
          <h2 id="profile" className="text-[clamp(2.25rem,5vw,3.75rem)]">
            Tus datos
          </h2>
          <ProfileForm fullName={user.fullName} email={user.email} />
        </section>

        <section aria-labelledby="password" className="grid max-w-2xl gap-8">
          <h2 id="password" className="text-[clamp(2.25rem,5vw,3.75rem)]">
            Contraseña
          </h2>
          <PasswordForm />
        </section>

        <section aria-labelledby="clubs" className="grid gap-8">
          <h2 id="clubs" className="text-[clamp(2.25rem,5vw,3.75rem)]">
            Tus clubes
          </h2>
          {clubs && clubs.length > 0 ? (
            <ul className="border-t border-white/15">
              {clubs.map((c) => (
                <li key={c.club_id} style={brandStyle({ primary: c.primary_color ?? undefined })} className="grid gap-3 border-b border-white/15 py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <span className="flex min-w-0 items-center gap-3">
                    <span aria-hidden className="display flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-fill text-xl text-brand-fill-foreground">
                      {initials(c.display_name)}
                    </span>
                    <span className="min-w-0">
                      <Link href={`/c/${c.slug}`} className="display block truncate text-2xl hover:underline">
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
