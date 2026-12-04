import { z } from "zod";
import { TOO_MANY, allowAction } from "@/core/security/rate-limit";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { can, getTenantContext } from "@/core/tenant/context";
import { buildPain008 } from "@/modules/sepa/xml";

/** The batch as a SEPA pain.008 file, for the club's bank (treasury.read.all). */
export async function GET(_req: Request, { params }: RouteContext<"/club/[club]/pagos/remesas/[batchId]/fichero">) {
  const { club, batchId } = await params;
  if (!z.uuid().safeParse(batchId).success) return new Response("No encontrado", { status: 404 });
  const user = await getSessionUser();
  const ctx = user ? await getTenantContext(club) : null;
  if (!ctx || !ctx.modules.has("treasury") || !can(ctx, "treasury.read.all")) return new Response("No encontrado", { status: 404 });
  if (!(await allowAction("export"))) return new Response(TOO_MANY, { status: 429, headers: { "Retry-After": "600" } });

  const supabase = await createClient();
  const [{ data: batch }, { data: settings }] = await Promise.all([
    supabase.from("sepa_batches").select("id, message_id, collection_date, status, created_at").eq("id", batchId).eq("club_id", ctx.clubId).maybeSingle(),
    supabase.from("treasury_settings").select("legal_name, iban, sepa_creditor_id, sepa_bic").eq("club_id", ctx.clubId).maybeSingle(),
  ]);
  if (!batch || batch.status === "cancelled" || !settings?.sepa_creditor_id || !settings.iban) return new Response("No encontrado", { status: 404 });
  const { data: items } = await supabase.from("sepa_batch_items").select("charge_id, mandate_id, amount_cents, sequence, status").eq("batch_id", batch.id).neq("status", "skipped");
  const list = items ?? [];
  const [{ data: charges }, { data: mandates }] = await Promise.all([
    list.length ? supabase.from("charges").select("id, description, player_id").in("id", list.map((i) => i.charge_id)) : Promise.resolve({ data: [] }),
    list.length ? supabase.from("sepa_mandates").select("id, reference, signed_on, debtor_name, iban").in("id", [...new Set(list.map((i) => i.mandate_id))]) : Promise.resolve({ data: [] }),
  ]);
  const playerIds = [...new Set((charges ?? []).map((c) => c.player_id))];
  const { data: players } = playerIds.length ? await supabase.from("players").select("id, first_name, last_name").in("id", playerIds) : { data: [] };
  const charge = new Map((charges ?? []).map((c) => [c.id, c]));
  const mandate = new Map((mandates ?? []).map((m) => [m.id, m]));
  const player = new Map((players ?? []).map((p) => [p.id, `${p.first_name} ${p.last_name}`]));

  const xml = buildPain008({
    messageId: batch.message_id,
    createdAt: new Date(batch.created_at),
    collectionDate: batch.collection_date,
    creditor: { name: settings.legal_name || ctx.branding.displayName, creditorId: settings.sepa_creditor_id, iban: settings.iban, bic: settings.sepa_bic },
    debits: list.map((i) => {
      const c = charge.get(i.charge_id);
      const m = mandate.get(i.mandate_id)!;
      return {
        endToEndId: i.charge_id.replace(/-/g, "").slice(0, 32),
        amountCents: i.amount_cents,
        mandateId: m.reference,
        mandateSignedOn: m.signed_on,
        debtorName: m.debtor_name,
        debtorIban: m.iban,
        sequence: i.sequence as "FRST" | "RCUR",
        remittance: `${c?.description ?? "Recibo"} - ${player.get(c?.player_id ?? "") ?? ""}`,
      };
    }),
  });
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Content-Disposition": `attachment; filename="remesa-${ctx.slug}-${batch.collection_date}.xml"`,
      "Cache-Control": "private, no-store",
    },
  });
}
