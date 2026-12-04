import "server-only";
import { SectionTitle } from "@/components/layout/page-header";
import { SubmitButton } from "@/components/forms/form-controls";
import { createClient } from "@/core/db/server";
import type { TenantContext } from "@/core/tenant/context";
import { formatDate } from "@/lib/dates";
import { myPlayers } from "@/modules/families/queries";
import { localDate } from "@/modules/training/time";
import { revokeMandate } from "../actions";
import { maskIban } from "../xml";
import { MandateForm } from "./sepa-forms";

type Mandate = { id: string; player_id: string; debtor_name: string; iban: string; reference: string; signed_on: string; signed_online: boolean };

async function sepaCreditor(ctx: TenantContext) {
  const supabase = await createClient();
  const { data } = await supabase.from("treasury_settings").select("sepa_creditor_id, legal_name, iban").eq("club_id", ctx.clubId).maybeSingle();
  if (!data?.sepa_creditor_id || !data.iban) return null;
  return { id: data.sepa_creditor_id, name: data.legal_name || ctx.branding.displayName };
}

function MandateSummary({ ctx, m, canRevoke }: { ctx: TenantContext; m: Mandate; canRevoke: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <p>
        <span className="block text-lg">
          Domiciliado en {maskIban(m.iban)} · {m.debtor_name}
        </span>
        <span className="text-sm text-muted-foreground">
          Mandato {m.reference} · firmado el {formatDate(`${m.signed_on}T12:00:00Z`, ctx.timezone)} {m.signed_online ? "en la app" : "en papel"}
        </span>
      </p>
      {canRevoke ? (
        <form action={revokeMandate}>
          <input type="hidden" name="slug" value={ctx.slug} />
          <input type="hidden" name="mandateId" value={m.id} />
          <SubmitButton variant="ghost" size="sm">
            Quitar domiciliación
          </SubmitButton>
        </form>
      ) : null}
    </div>
  );
}

/** Staff view, on a player's finance page. */
export async function PlayerDirectDebit({ ctx, playerId, playerName, canWrite }: { ctx: TenantContext; playerId: string; playerName: string; canWrite: boolean }) {
  const creditor = await sepaCreditor(ctx);
  if (!creditor) return null;
  const supabase = await createClient();
  const { data: m } = await supabase
    .from("sepa_mandates")
    .select("id, player_id, debtor_name, iban, reference, signed_on, signed_online")
    .eq("player_id", playerId)
    .eq("status", "active")
    .maybeSingle();
  return (
    <section aria-labelledby="t-sepa" className="grid gap-6">
      <SectionTitle id="t-sepa">Domiciliación</SectionTitle>
      {m ? <MandateSummary ctx={ctx} m={m} canRevoke={canWrite} /> : <p className="text-muted-foreground">Paga sus recibos de otra forma.</p>}
      {canWrite ? (
        <details className="panel p-6 sm:p-8">
          <summary className="cursor-pointer text-lg">{m ? "Cambiar la cuenta (mandato nuevo)" : "Apuntar un mandato firmado en papel"}</summary>
          <div className="mt-6">
            <MandateForm
              slug={ctx.slug}
              playerId={playerId}
              staff
              creditorName={creditor.name}
              creditorId={creditor.id}
              today={localDate(new Date(), ctx.timezone)}
              defaultName={m?.debtor_name}
            />
          </div>
          <p className="mt-4 text-sm text-muted-foreground">Guarda el papel firmado por la familia de {playerName}: el banco puede pedirlo si hay una reclamación.</p>
        </details>
      ) : null}
    </section>
  );
}

/** Families: pay the club's receipts by direct debit, one mandate per player. */
export async function FamilyDirectDebit({ ctx, playerId }: { ctx: TenantContext; playerId?: string }) {
  if (!ctx.modules.has("treasury")) return null;
  const creditor = await sepaCreditor(ctx);
  if (!creditor) return null;
  const players = (await myPlayers(ctx.clubId)).filter((p) => p.canManage && (!playerId || p.id === playerId));
  if (players.length === 0) return null;
  const supabase = await createClient();
  const { data: mandates } = await supabase
    .from("sepa_mandates")
    .select("id, player_id, debtor_name, iban, reference, signed_on, signed_online")
    .in("player_id", players.map((p) => p.id))
    .eq("status", "active");
  const byPlayer = new Map((mandates ?? []).map((m) => [m.player_id, m]));
  const today = localDate(new Date(), ctx.timezone);

  return (
    <section aria-labelledby="t-domiciliacion" className="grid gap-6">
      <SectionTitle id="t-domiciliacion">Domiciliación bancaria</SectionTitle>
      <p className="max-w-3xl text-muted-foreground">
        Con la domiciliación, {creditor.name} carga los recibos en tu cuenta en cada remesa y no tienes que acordarte de pagar. Puedes quitarla cuando
        quieras.
      </p>
      <ul className="border-t border-border">
        {players.map((p) => {
          const m = byPlayer.get(p.id);
          return (
            <li key={p.id} className="grid gap-4 border-b border-border py-6">
              {players.length > 1 || !m ? <p className="display text-2xl">{p.first_name} {p.last_name}</p> : null}
              {m ? (
                <MandateSummary ctx={ctx} m={m} canRevoke />
              ) : (
                <details>
                  <summary className="cursor-pointer text-lg underline-offset-4 hover:underline">Domiciliar sus recibos</summary>
                  <div className="mt-6">
                    <MandateForm slug={ctx.slug} playerId={p.id} staff={false} creditorName={creditor.name} creditorId={creditor.id} today={today} />
                  </div>
                </details>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
