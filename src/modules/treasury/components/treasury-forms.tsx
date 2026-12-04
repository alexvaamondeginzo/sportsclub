"use client";

import { StickySubmit } from "@/components/forms/form-section";
import { useActionState, useMemo, useState } from "react";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  assignFee,
  createCharges,
  endAssignment,
  generateCharges,
  registerPayment,
  saveDiscountRules,
  saveFeePlan,
  saveTreasurySettings,
  setLargeFamily,
  voidCharge,
} from "../actions";
import {
  FEE_KIND_LABELS,
  FEE_KINDS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  PERIODICITIES,
  PERIODICITY_LABELS,
  centsToInput,
  formatEuros,
  formatIban,
  type FeeKind,
  type Periodicity,
} from "../money";

const kindOptions = FEE_KINDS.map((k) => ({ value: k, label: FEE_KIND_LABELS[k] }));

// ------------------------------------------------------------------ fee plans

const INSTALLMENT_OPTIONS = Array.from({ length: 12 }, (_, i) => ({
  value: String(i + 1),
  label: i === 0 ? "De una vez" : `En ${i + 1} plazos mensuales`,
}));

export function FeePlanForm({
  slug,
  plan,
}: {
  slug: string;
  plan?: { id: string; name: string; kind: FeeKind; periodicity: Periodicity; amount_cents: number; discounts_apply: boolean; installments: number };
}) {
  const [state, action] = useActionState(saveFeePlan, null);
  const [periodicity, setPeriodicity] = useState<Periodicity>(plan?.periodicity ?? "monthly");
  const splittable = periodicity === "yearly" || periodicity === "one_off";
  return (
    <form action={action} className="grid gap-6" noValidate>
      <input type="hidden" name="slug" value={slug} />
      {plan ? <input type="hidden" name="feePlanId" value={plan.id} /> : null}
      <div className="grid gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] md:items-end">
        <TextField name="name" label="Nombre" placeholder="Ej.: Cuota mensual escuela" defaultValue={plan?.name} required state={state} />
        <SelectField
          name="periodicity"
          label="Se cobra"
          defaultValue={periodicity}
          onChange={(e) => setPeriodicity(e.target.value as Periodicity)}
          options={PERIODICITIES.map((p) => ({ value: p, label: PERIODICITY_LABELS[p] }))}
        />
        <SelectField name="kind" label="Tipo" defaultValue={plan?.kind ?? "membership_fee"} options={kindOptions} />
        <TextField name="amount" label="Importe (€)" inputMode="decimal" placeholder="30" defaultValue={centsToInput(plan?.amount_cents)} required state={state} />
      </div>
      <div className="grid gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_auto] md:items-end">
        <label className="flex items-start gap-3 md:self-center">
          <input type="checkbox" name="discountsApply" defaultChecked={plan?.discounts_apply ?? true} className="mt-1 size-5 accent-foreground" />
          <span>
            <span className="block">Se le aplican los descuentos del club</span>
            <span className="block text-sm text-muted-foreground">Hermanos y familia numerosa. Quítalo en la licencia o el seguro, por ejemplo.</span>
          </span>
        </label>
        {splittable ? (
          <SelectField
            name="installments"
            label="Cómo se paga"
            defaultValue={String(plan?.installments ?? 1)}
            options={INSTALLMENT_OPTIONS}
          />
        ) : (
          <input type="hidden" name="installments" value="1" />
        )}
        <SubmitButton variant={plan ? "outline" : "default"} pendingLabel="Guardando…">
          {plan ? "Guardar" : "Crear tipo de cuota"}
        </SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function GenerateChargesForm({ slug, label, day }: { slug: string; label: string; day?: string }) {
  const [state, action] = useActionState(generateCharges, null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-4">
      <input type="hidden" name="slug" value={slug} />
      {day ? <input type="hidden" name="day" value={day} /> : null}
      <SubmitButton variant="outline" pendingLabel="Generando…">
        {label}
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

// ------------------------------------------------------------------ discounts

export function DiscountRulesForm({
  slug,
  rules,
}: {
  slug: string;
  rules: { sibling_second_pct: number; sibling_third_pct: number; large_family_pct: number };
}) {
  const [state, action] = useActionState(saveDiscountRules, null);
  const pct = (n: number) => (n > 0 ? String(n) : "");
  return (
    <form action={action} className="grid max-w-4xl gap-6" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <div className="grid gap-6 sm:grid-cols-3">
        <TextField name="siblingSecondPct" label="2.º hermano (%)" inputMode="numeric" placeholder="0" defaultValue={pct(rules.sibling_second_pct)} state={state} />
        <TextField name="siblingThirdPct" label="3.º hermano y siguientes (%)" inputMode="numeric" placeholder="0" defaultValue={pct(rules.sibling_third_pct)} state={state} />
        <TextField name="largeFamilyPct" label="Familia numerosa (%)" inputMode="numeric" placeholder="0" defaultValue={pct(rules.large_family_pct)} state={state} />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton pendingLabel="Guardando…">Guardar descuentos</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function LargeFamilyForm({
  slug,
  playerId,
  largeFamily,
  until,
}: {
  slug: string;
  playerId: string;
  largeFamily: boolean;
  until: string | null;
}) {
  const [state, action] = useActionState(setLargeFamily, null);
  const [checked, setChecked] = useState(largeFamily);
  return (
    <form action={action} className="flex flex-wrap items-end gap-x-6 gap-y-4" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="playerId" value={playerId} />
      <label className="flex items-center gap-3 self-center">
        <input type="checkbox" name="largeFamily" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="size-5 accent-foreground" />
        <span>Familia numerosa</span>
      </label>
      {checked ? (
        <TextField name="until" label="Título válido hasta" type="date" optional defaultValue={until ?? undefined} state={state} className="w-48" />
      ) : null}
      <SubmitButton variant="outline" size="sm" pendingLabel="Guardando…">
        Guardar
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

// ------------------------------------------------------------------ fees of a player

export function AssignFeeForm({
  slug,
  playerId,
  plans,
  today,
}: {
  slug: string;
  playerId: string;
  plans: { id: string; label: string }[];
  today: string;
}) {
  const [state, action] = useActionState(assignFee, null);
  if (plans.length === 0) return <p className="text-muted-foreground">Crea primero los tipos de cuota en Pagos → Tipos de cuota.</p>;
  return (
    <form action={action} className="grid gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="playerId" value={playerId} />
      <SelectField name="feePlanId" label="Tipo de cuota" options={plans.map((p) => ({ value: p.id, label: p.label }))} state={state} />
      <TextField name="customAmount" label="Importe propio (€)" inputMode="decimal" hint="Vacío = el de la cuota, con sus descuentos" state={state} />
      <TextField name="startsOn" label="Desde" type="date" defaultValue={today} required state={state} />
      <SubmitButton pendingLabel="Asignando…">Asignar</SubmitButton>
      <SelectField
        name="installments"
        label="Pago a plazos"
        defaultValue=""
        options={[{ value: "", label: "Como diga la cuota" }, ...INSTALLMENT_OPTIONS]}
        state={state}
      />
      <div className="md:col-span-4">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function EndAssignmentForm({ slug, playerId, assignmentId, today }: { slug: string; playerId: string; assignmentId: string; today: string }) {
  const [state, action] = useActionState(endAssignment, null);
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)}>
        Dejar de cobrar
      </Button>
    );
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="playerId" value={playerId} />
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <TextField name="endsOn" label="Último día" type="date" defaultValue={today} required state={state} className="w-44" />
      <SubmitButton variant="outline" size="sm" pendingLabel="Guardando…">
        Confirmar
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

// ------------------------------------------------------------------ a charge: pay, waive, cancel

type Mode = null | "pay" | "waived" | "cancelled";

export function ChargeActions({
  slug,
  playerId,
  chargeId,
  outstanding,
  hasPayments,
  today,
  description,
}: {
  slug: string;
  playerId: string;
  chargeId: string;
  outstanding: number;
  hasPayments: boolean;
  today: string;
  description: string;
}) {
  const [mode, setMode] = useState<Mode>(null);
  const [payState, pay] = useActionState(registerPayment, null);
  const [voidState, voidAction] = useActionState(voidCharge, null);
  const hidden = (
    <>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="playerId" value={playerId} />
      <input type="hidden" name="chargeId" value={chargeId} />
    </>
  );

  if (mode === "pay")
    return (
      <form action={pay} className="grid gap-5 rounded-2xl p-5 ring-1 ring-border md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.5fr)] md:items-end" noValidate>
        {hidden}
        <TextField name="amount" label="Importe (€)" inputMode="decimal" defaultValue={centsToInput(outstanding)} required state={payState} />
        <TextField name="paidOn" label="Fecha" type="date" defaultValue={today} required state={payState} />
        <SelectField name="method" label="Cómo" defaultValue="cash" options={PAYMENT_METHODS.map((m) => ({ value: m, label: PAYMENT_METHOD_LABELS[m] }))} state={payState} />
        <TextField name="reference" label="Referencia (opcional)" placeholder="Nº de transferencia…" state={payState} />
        <div className="flex flex-wrap items-center gap-3 md:col-span-4">
          <SubmitButton pendingLabel="Guardando…" aria-label={`Guardar pago de ${description}`}>
            Guardar pago
          </SubmitButton>
          <Button type="button" variant="ghost" onClick={() => setMode(null)}>
            Cancelar
          </Button>
          <FormMessage state={payState} />
        </div>
      </form>
    );

  if (mode === "waived" || mode === "cancelled")
    return (
      <form action={voidAction} className="grid gap-5 rounded-2xl p-5 ring-1 ring-border md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        {hidden}
        <input type="hidden" name="status" value={mode} />
        <TextField
          name="reason"
          label={mode === "waived" ? `Motivo para perdonar ${formatEuros(outstanding)}` : "Motivo para anular el recibo"}
          placeholder={mode === "waived" ? "Ej.: beca, lesión…" : "Ej.: recibo duplicado"}
          state={voidState}
        />
        <div className="flex flex-wrap items-center gap-3">
          <SubmitButton variant={mode === "cancelled" ? "destructive" : "default"} pendingLabel="Guardando…">
            {mode === "waived" ? "Perdonar" : "Anular recibo"}
          </SubmitButton>
          <Button type="button" variant="ghost" onClick={() => setMode(null)}>
            Volver
          </Button>
        </div>
        <div className="md:col-span-2">
          <FormMessage state={voidState} />
        </div>
      </form>
    );

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" size="sm" onClick={() => setMode("pay")} aria-label={`Registrar pago de ${description}`}>
        Registrar pago
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={() => setMode("waived")}>
        Perdonar
      </Button>
      {!hasPayments ? (
        <Button type="button" variant="ghost" size="sm" onClick={() => setMode("cancelled")}>
          Anular
        </Button>
      ) : null}
      <FormMessage state={payState} />
    </div>
  );
}

// ------------------------------------------------------------------ one charge to many players

type Pick = { id: string; name: string; groupIds: string[] };

export function BulkChargeForm({
  slug,
  players,
  groups,
  today,
  preselected,
}: {
  slug: string;
  players: Pick[];
  groups: { id: string; name: string }[];
  today: string;
  preselected?: string;
}) {
  const [state, action] = useActionState(createCharges, null);
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Set<string>>(() => new Set(preselected ? [preselected] : []));
  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return players.filter((p) => words.every((w) => p.name.toLowerCase().includes(w)));
  }, [players, q]);
  const toggle = (ids: string[], on: boolean) =>
    setPicked((s) => {
      const n = new Set(s);
      for (const id of ids) {
        if (on) n.add(id);
        else n.delete(id);
      }
      return n;
    });
  const errors = state && !state.ok ? state.fieldErrors?.playerIds : undefined;

  return (
    <form action={action} className="grid gap-10" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <div className="grid gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <TextField name="description" label="Concepto" placeholder="Ej.: Inscripción torneo de Navidad" required state={state} />
        <SelectField name="kind" label="Tipo" defaultValue="competition_entry" options={kindOptions} />
        <TextField name="amount" label="Importe por jugador (€)" inputMode="decimal" required state={state} />
        <TextField name="dueOn" label="Vence" type="date" defaultValue={today} required state={state} />
      </div>
      <TextField name="notes" label="Nota interna (opcional)" state={state} />

      <fieldset className="grid gap-5">
        <legend className="display mb-4 text-3xl">
          Jugadores <span className="ml-2 text-muted-foreground">{picked.size}</span>
        </legend>
        <div className="flex flex-wrap items-end gap-4">
          <label className="grid min-w-60 flex-1 gap-1">
            <span className="text-sm text-muted-foreground">Buscar</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} className="field h-11 text-base" placeholder="Nombre o apellidos" />
          </label>
          <Button type="button" variant="outline" size="sm" onClick={() => toggle(list.map((p) => p.id), true)}>
            Marcar {q ? "los que salen" : "todos"}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setPicked(new Set())}>
            Ninguno
          </Button>
        </div>
        {groups.length > 0 ? (
          <div className="flex flex-wrap gap-2" aria-label="Marcar un grupo entero">
            {groups.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => toggle(players.filter((p) => p.groupIds.includes(g.id)).map((p) => p.id), true)}
                className="display px-3 py-1.5 text-lg text-muted-foreground ring-1 ring-input hover:text-foreground"
              >
                + {g.name}
              </button>
            ))}
          </div>
        ) : null}
        <ul className="grid max-h-[28rem] overflow-y-auto border-t border-border sm:grid-cols-2">
          {list.map((p) => (
            <li key={p.id} className="border-b border-border">
              <label className="flex cursor-pointer items-center gap-4 py-3 pr-4 hover:bg-muted/60">
                <input
                  type="checkbox"
                  name="playerIds"
                  value={p.id}
                  checked={picked.has(p.id)}
                  onChange={(e) => toggle([p.id], e.target.checked)}
                  className="size-5 accent-foreground"
                />
                <span className="truncate">{p.name}</span>
              </label>
            </li>
          ))}
          {list.length === 0 ? <li className="py-4 text-muted-foreground">Ningún jugador coincide.</li> : null}
        </ul>
        {errors ? <p className="text-sm text-destructive">{errors[0]}</p> : null}
      </fieldset>

      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton size="lg" pendingLabel="Creando…">
          {picked.size === 1 ? "Crear 1 recibo" : `Crear ${picked.size} recibos`}
        </SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ settings

const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

export function TreasurySettingsForm({
  slug,
  settings,
}: {
  slug: string;
  settings: {
    auto_charges: boolean;
    payment_reminders: boolean;
    due_day: number;
    season_start_month: number;
    legal_name: string | null;
    tax_id: string | null;
    iban: string | null;
    payment_instructions: string | null;
    sepa_creditor_id: string | null;
    sepa_bic: string | null;
  };
}) {
  const [state, action] = useActionState(saveTreasurySettings, null);
  return (
    <form action={action} className="grid max-w-4xl gap-12" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <fieldset className="grid gap-6">
        <legend className="display mb-4 text-3xl">Cobros</legend>
        <label className="flex items-start gap-4">
          <input type="checkbox" name="autoCharges" defaultChecked={settings.auto_charges} className="mt-1 size-5 accent-foreground" />
          <span>
            <span className="block text-lg">Crear los recibos solos al empezar cada periodo</span>
            <span className="block text-sm text-muted-foreground">Cada noche se crean los del mes (o trimestre, o temporada) en curso. Si lo quitas, usa el botón «Generar recibos» del panel.</span>
          </span>
        </label>
        <label className="flex items-start gap-4">
          <input type="checkbox" name="paymentReminders" defaultChecked={settings.payment_reminders} className="mt-1 size-5 accent-foreground" />
          <span>
            <span className="block text-lg">Recordar los pagos a las familias por correo</span>
            <span className="block text-sm text-muted-foreground">
              Un aviso 3 días antes del vencimiento y otro a los 3 y a los 10 días si sigue pendiente; después, nada más. Los lunes, quien gestiona los pagos recibe un resumen de lo atrasado.
            </span>
          </span>
        </label>
        <div className="grid gap-6 sm:grid-cols-2">
          <SelectField
            name="dueDay"
            label="Día de vencimiento"
            defaultValue={String(settings.due_day)}
            options={Array.from({ length: 28 }, (_, i) => ({ value: String(i + 1), label: `Día ${i + 1} del periodo` }))}
          />
          <SelectField
            name="seasonStartMonth"
            label="La temporada empieza en"
            defaultValue={String(settings.season_start_month)}
            options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))}
          />
        </div>
      </fieldset>
      <fieldset className="grid gap-6">
        <legend className="display mb-4 text-3xl">Justificantes y pago por transferencia</legend>
        <div className="grid gap-6 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <TextField name="legalName" label="Razón social" optional defaultValue={settings.legal_name ?? ""} placeholder="Club Deportivo…" state={state} />
          <TextField name="taxId" label="NIF / CIF" optional defaultValue={settings.tax_id ?? ""} state={state} />
        </div>
        <TextField name="iban" label="IBAN para transferencias" optional defaultValue={formatIban(settings.iban)} placeholder="ES00 0000 0000 0000 0000 0000" state={state} />
        <div className="grid gap-1">
          <Label htmlFor="pi">Instrucciones para las familias (opcional)</Label>
          <Textarea id="pi" name="paymentInstructions" rows={3} maxLength={400} defaultValue={settings.payment_instructions ?? ""} placeholder="Indica en el concepto el nombre del jugador y el mes." />
        </div>
      </fieldset>
      <fieldset className="grid gap-6">
        <legend className="display mb-4 text-3xl">Domiciliación bancaria (SEPA)</legend>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Para cobrar los recibos por domiciliación. El identificador de acreedor lo da el banco del club al contratar las remesas de adeudos (SEPA
          Core). Con él, las familias pueden firmar el mandato en la app y el club genera el fichero de cada remesa en Pagos → Remesas.
        </p>
        <div className="grid gap-6 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <TextField name="sepaCreditorId" label="Identificador de acreedor SEPA" optional defaultValue={settings.sepa_creditor_id ?? ""} placeholder="ES12ZZZB12345678" state={state} />
          <TextField name="sepaBic" label="BIC del banco del club" optional defaultValue={settings.sepa_bic ?? ""} placeholder="CAIXESBBXXX" state={state} />
        </div>
      </fieldset>
      <StickySubmit>
        <SubmitButton pendingLabel="Guardando…">Guardar ajustes</SubmitButton>
        <FormMessage state={state} />
      </StickySubmit>
    </form>
  );
}
