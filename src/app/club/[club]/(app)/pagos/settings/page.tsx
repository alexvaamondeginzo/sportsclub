import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/core/db/server";
import { can } from "@/core/tenant/context";
import { requireTreasury } from "@/modules/treasury/access";
import { TreasurySettingsForm } from "@/modules/treasury/components/treasury-forms";

export const metadata: Metadata = { title: "Ajustes de pagos" };

export default function TreasurySettingsPage(props: PageProps<"/club/[club]/pagos/settings">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Settings params={props.params} />
    </Suspense>
  );
}

async function Settings({ params }: { params: PageProps<"/club/[club]/pagos/settings">["params"] }) {
  const { club } = await params;
  const { ctx } = await requireTreasury(club);
  if (!can(ctx, "club.manage")) notFound();
  const supabase = await createClient();
  const { data } = await supabase
    .from("treasury_settings")
    .select("auto_charges, payment_reminders, due_day, season_start_month, legal_name, tax_id, iban, payment_instructions, sepa_creditor_id, sepa_bic")
    .eq("club_id", ctx.clubId)
    .maybeSingle();

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-14">
      <div className="grid gap-10">
        <BackLink href={`/club/${ctx.slug}/pagos`}>Pagos</BackLink>
        <PageHeader title="Ajustes de pagos" description="Cuándo se cobra y qué datos salen en los justificantes y en las instrucciones de pago a las familias." />
      </div>
      <TreasurySettingsForm
        slug={ctx.slug}
        settings={data ?? { auto_charges: true, payment_reminders: true, due_day: 5, season_start_month: 9, legal_name: null, tax_id: null, iban: null, payment_instructions: null, sepa_creditor_id: null, sepa_bic: null }}
      />
    </div>
  );
}
