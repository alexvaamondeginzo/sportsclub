import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SubmitButton } from "@/components/forms/form-controls";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { getPublicClub } from "@/modules/branding/public";
import { setClubModule, setClubStatus, setClubWhiteLabel } from "@/modules/platform/actions";
import { BackToPlatform, InviteAdminForm } from "@/modules/platform/components/create-club-form";
import { ClubStatusBadge } from "@/modules/platform/components/status";
import { clubIdSchema } from "@/modules/platform/schemas";

export const metadata: Metadata = { title: "Club" };

export default function PlatformClubPage(props: PageProps<"/platform/clubs/[clubId]">) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-16">
      <BackToPlatform />
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <ClubDetail params={props.params} />
      </Suspense>
    </div>
  );
}

async function ClubDetail({ params }: { params: PageProps<"/platform/clubs/[clubId]">["params"] }) {
  const { clubId } = await params;
  if (!clubIdSchema.safeParse(clubId).success) notFound();

  const supabase = await createClient();
  const [{ data: clubs }, { data: modules }] = await Promise.all([
    supabase.rpc("platform_clubs"),
    supabase.from("modules").select("key, name, description, is_available, sort").order("sort"),
  ]);
  const club = clubs?.find((c) => c.club_id === clubId);
  if (!club) notFound();
  const enabled = new Set(club.modules ?? []);
  const brand = await getPublicClub({ id: club.club_id }, { anyStatus: true });

  return (
    <>
      <header>
        <h1 className="text-[clamp(3.25rem,8vw,7rem)] break-words">{club.name}</h1>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <ClubStatusBadge status={club.status} />
          <span className="text-sm text-muted-foreground">/club/{club.slug}/mi-zona</span>
        </div>
      </header>

      <section aria-labelledby="status" className="grid gap-4">
        <h2 id="status" className="text-[clamp(2rem,4vw,3rem)]">
          Estado
        </h2>
        <p className="text-sm text-muted-foreground">
          Un club suspendido queda bloqueado para todos sus miembros; sus datos se conservan.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {(["active", "trial", "suspended"] as const).map((status) => (
            <form key={status} action={setClubStatus}>
              <input type="hidden" name="clubId" value={club.club_id} />
              <input type="hidden" name="status" value={status} />
              <SubmitButton
                type="submit"
                variant={club.status === status ? "secondary" : status === "suspended" ? "destructive" : "outline"}
                disabled={club.status === status}
                size="sm"
              >
                {status === "active" ? "Activar" : status === "trial" ? "Pasar a prueba" : "Suspender"}
              </SubmitButton>
            </form>
          ))}
        </div>
      </section>

      <section aria-labelledby="white-label" className="grid gap-4">
        <h2 id="white-label" className="text-[clamp(2rem,4vw,3rem)]">
          Marca propia premium
        </h2>
        <p className="max-w-2xl text-muted-foreground">
          {brand?.whiteLabel
            ? "Activada: el club no muestra «Con SportsClub» en su app, su página pública ni al entrar."
            : "Todos los clubes ponen su logotipo y colores. Con esta ventaja, además, desaparece «Con SportsClub»."}
        </p>
        <form action={setClubWhiteLabel}>
          <input type="hidden" name="clubId" value={club.club_id} />
          <input type="hidden" name="enabled" value={brand?.whiteLabel ? "false" : "true"} />
          <SubmitButton variant={brand?.whiteLabel ? "outline" : "default"}>
            {brand?.whiteLabel ? "Volver a mostrar «Con SportsClub»" : "Quitar «Con SportsClub»"}
          </SubmitButton>
        </form>
      </section>

      <section aria-labelledby="modules" className="grid gap-4">
        <h2 id="modules" className="text-[clamp(2rem,4vw,3rem)]">
          Módulos
        </h2>
        <ul className="border-t border-white/15">
          {(modules ?? []).map((m) => {
            const on = enabled.has(m.key);
            return (
              <li key={m.key} className="flex items-center gap-5 border-b border-white/15 py-5">
                <span
                  aria-hidden
                  className={on ? "size-2.5 shrink-0 rounded-full bg-white" : "size-2.5 shrink-0 rounded-full ring-1 ring-white/40"}
                />
                <div className="min-w-0 flex-1">
                  <p className="display text-2xl">{m.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {m.is_available ? m.description : "Todavía no disponible en la plataforma"}
                  </p>
                </div>
                <form action={setClubModule}>
                  <input type="hidden" name="clubId" value={club.club_id} />
                  <input type="hidden" name="module" value={m.key} />
                  <input type="hidden" name="enabled" value={on ? "false" : "true"} />
                  <SubmitButton size="sm" variant={on ? "outline" : "default"} disabled={!m.is_available && !on}>
                    {on ? "Desactivar" : "Activar"}
                  </SubmitButton>
                </form>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="admin" className="grid max-w-2xl gap-4">
        <h2 id="admin" className="text-[clamp(2rem,4vw,3rem)]">
          Invitar a un administrador
        </h2>
        <p className="text-sm text-muted-foreground">
          {club.admins > 0
            ? `El club tiene ${club.admins === 1 ? "1 administrador" : `${club.admins} administradores`}. Puedes invitar a otro.`
            : "El club no tiene administrador todavía. Crea una invitación nueva si la anterior se perdió o caducó."}
        </p>
        <InviteAdminForm clubId={club.club_id} />
      </section>
    </>
  );
}
