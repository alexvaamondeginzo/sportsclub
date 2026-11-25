import { csvCell } from "@/lib/csv";
import { TOO_MANY, allowAction } from "@/core/security/rate-limit";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { can, getTenantContext } from "@/core/tenant/context";
import { CHARGE_STATUS_LABELS, FEE_KIND_LABELS, PAYMENT_METHOD_LABELS, type ChargeStatus, type FeeKind, type PaymentMethod } from "@/modules/treasury/money";
import { isIsoDate, localDate } from "@/modules/training/time";
import { EXPENSE_CATEGORY_LABELS, EXPENSE_METHOD_LABELS, type ExpenseCategory, type ExpenseMethod } from "@/modules/treasury/expenses";

const cell = csvCell;
/** 2550 → "25,50" (Excel in Spanish reads it as a number). */
const euros = (cents: number | bigint) => (Number(cents) / 100).toFixed(2).replace(".", ",");

/** CSV of charges or payments in a date range, for the club's accountant (treasury.read.all). */
export async function GET(req: Request, { params }: RouteContext<"/club/[club]/pagos/export">) {
  const { club } = await params;
  const user = await getSessionUser();
  const ctx = user ? await getTenantContext(club) : null;
  if (!ctx || !ctx.modules.has("treasury") || !can(ctx, "treasury.read.all")) return new Response("No encontrado", { status: 404 });
  if (!(await allowAction("export"))) return new Response(TOO_MANY, { status: 429, headers: { "Retry-After": "600" } });

  const url = new URL(req.url);
  const today = localDate(new Date(), ctx.timezone);
  const from = isIsoDate(url.searchParams.get("desde")) ? url.searchParams.get("desde")! : `${today.slice(0, 7)}-01`;
  const to = isIsoDate(url.searchParams.get("hasta")) ? url.searchParams.get("hasta")! : today;
  const tipo = url.searchParams.get("tipo");
  const kind = tipo === "pagos" ? "pagos" : tipo === "gastos" ? "gastos" : "cargos";
  const supabase = await createClient();

  let header: string[];
  let lines: string[];
  if (kind === "gastos") {
    const line = url.searchParams.get("linea");
    let q = supabase
      .from("expenses")
      .select("spent_on, concept, supplier, category, amount_cents, method, subsidy_line, document_id")
      .eq("club_id", ctx.clubId)
      .gte("spent_on", from)
      .lte("spent_on", to)
      .order("spent_on");
    if (line && line.length <= 120) q = q.eq("subsidy_line", line);
    const { data } = await q;
    header = ["Fecha", "Concepto", "Proveedor", "Categoría", "Importe (€)", "Forma de pago", "Subvención", "Factura"];
    lines = (data ?? []).map((e) =>
      [
        e.spent_on,
        e.concept,
        e.supplier,
        EXPENSE_CATEGORY_LABELS[e.category as ExpenseCategory],
        euros(e.amount_cents),
        EXPENSE_METHOD_LABELS[e.method as ExpenseMethod],
        e.subsidy_line,
        e.document_id ? "Sí" : "No",
      ]
        .map(cell)
        .join(";"),
    );
  } else if (kind === "pagos") {
    const { data } = await supabase.rpc("club_payments", { p_club: ctx.clubId, p_from: from, p_to: to });
    header = ["Justificante", "Fecha", "Jugador", "Concepto", "Importe (€)", "Forma de pago", "Referencia"];
    lines = (data ?? [])
      .slice()
      .reverse()
      .map((p) =>
        [p.receipt_number, p.paid_on, p.player_name, p.description, euros(p.amount_cents), PAYMENT_METHOD_LABELS[p.method as PaymentMethod], p.reference]
          .map(cell)
          .join(";"),
      );
  } else {
    const { data } = await supabase.rpc("club_charges", { p_club: ctx.clubId, p_from: from, p_to: to });
    header = ["Vencimiento", "Jugador", "Concepto", "Tipo", "Importe (€)", "Pagado (€)", "Pendiente (€)", "Estado", "Motivo"];
    lines = (data ?? []).map((c) => {
      const live = c.status !== "cancelled" && c.status !== "waived";
      return [
        c.due_on,
        c.player_name,
        c.description,
        FEE_KIND_LABELS[c.kind as FeeKind],
        euros(c.amount_cents),
        euros(c.paid_cents),
        euros(live ? c.amount_cents - Number(c.paid_cents) : 0),
        CHARGE_STATUS_LABELS[c.status as ChargeStatus],
        c.voided_reason,
      ]
        .map(cell)
        .join(";");
    });
  }

  const body = `﻿${header.join(";")}\r\n${lines.join("\r\n")}\r\n`;
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${kind}-${ctx.slug}-${from}-${to}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
