"use client";

import { useActionState, useState } from "react";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { centsToInput } from "@/modules/treasury/money";
import { addEntry, makeDraw, recordResult, saveTournament, updateEntry } from "../actions";
import { FORMAT_HINTS, FORMAT_LABELS, FORMATS, PLAY_LABELS, type Format } from "../catalog";

type Option = { value: string; label: string };

export type TournamentInitial = {
  id: string;
  name: string;
  description: string | null;
  format: Format;
  play: "singles" | "doubles";
  category_id: string | null;
  starts_on: string | null;
  ends_on: string | null;
  closes_on: string | null;
  max_entries: number | null;
  entry_fee_cents: number;
  families_can_enter: boolean;
  groups_count: number | null;
  qualifiers_per_group: number | null;
  points_win: number;
  points_loss: number;
};

export function TournamentForm({ slug, categories, initial }: { slug: string; categories: Option[]; initial?: TournamentInitial }) {
  const [state, action] = useActionState(saveTournament, null);
  const [format, setFormat] = useState<Format>(initial?.format ?? "knockout");
  const [play, setPlay] = useState<"singles" | "doubles">(initial?.play ?? "singles");
  const locked = !!initial;
  return (
    <form action={action} className="grid max-w-4xl gap-10" noValidate>
      <input type="hidden" name="slug" value={slug} />
      {initial ? <input type="hidden" name="tournamentId" value={initial.id} /> : null}
      <TextField name="name" label="Nombre" placeholder="Ej.: Open de Navidad" defaultValue={initial?.name} required maxLength={120} state={state} />

      {/* Outside the fieldset: a disabled fieldset would not submit them. */}
      {locked ? (
        <>
          <input type="hidden" name="format" value={format} />
          <input type="hidden" name="play" value={play} />
        </>
      ) : null}
      <fieldset className="grid gap-6" disabled={locked}>
        <legend className="display mb-4 text-3xl">Formato</legend>
        <div className="grid gap-6 sm:grid-cols-2">
          <SelectField
            name={locked ? "_format" : "format"}
            label="Formato"
            value={format}
            onChange={(e) => {
              const f = e.target.value as Format;
              setFormat(f);
              if (f === "americano") setPlay("singles");
            }}
            options={FORMATS.map((f) => ({ value: f, label: FORMAT_LABELS[f] }))}
          />
          <SelectField
            name={locked ? "_play" : "play"}
            label="Se juega"
            value={play}
            onChange={(e) => setPlay(e.target.value as "singles" | "doubles")}
            options={(format === "americano" ? (["singles"] as const) : (["singles", "doubles"] as const)).map((p) => ({ value: p, label: PLAY_LABELS[p] }))}
            state={state}
          />
        </div>
        <p className="text-muted-foreground">{FORMAT_HINTS[format]}</p>
        {locked ? <p className="text-sm text-muted-foreground">El formato no se puede cambiar una vez creado el torneo.</p> : null}
      </fieldset>

      {format === "groups_knockout" ? (
        <div className="grid gap-6 sm:grid-cols-2">
          <TextField name="groupsCount" label="Número de grupos" type="number" min={1} max={16} defaultValue={initial?.groups_count ?? 2} required state={state} />
          <TextField name="qualifiers" label="Pasan de cada grupo" type="number" min={1} max={8} defaultValue={initial?.qualifiers_per_group ?? 2} required state={state} />
        </div>
      ) : null}
      {format === "league" || format === "groups_knockout" ? (
        <div className="grid gap-6 sm:grid-cols-2">
          <TextField name="pointsWin" label="Puntos por victoria" type="number" min={0} max={10} defaultValue={initial?.points_win ?? 3} state={state} />
          <TextField name="pointsLoss" label="Puntos por derrota" type="number" min={0} max={10} defaultValue={initial?.points_loss ?? 0} state={state} />
        </div>
      ) : null}

      <fieldset className="grid gap-6">
        <legend className="display mb-4 text-3xl">Fechas e inscripción</legend>
        <div className="grid gap-6 sm:grid-cols-3">
          <TextField name="startsOn" label="Empieza" type="date" defaultValue={initial?.starts_on ?? ""} state={state} />
          <TextField name="endsOn" label="Termina" type="date" defaultValue={initial?.ends_on ?? ""} state={state} />
          <TextField name="closesOn" label="Inscripciones hasta" type="date" defaultValue={initial?.closes_on ?? ""} state={state} />
        </div>
        <div className="grid gap-6 sm:grid-cols-3">
          <TextField name="maxEntries" label={play === "doubles" ? "Máximo de parejas" : "Máximo de inscritos"} type="number" min={2} max={128} defaultValue={initial?.max_entries ?? ""} state={state} />
          <TextField name="fee" label="Inscripción por jugador (€)" inputMode="decimal" placeholder="0" defaultValue={initial ? centsToInput(initial.entry_fee_cents) : ""} hint="Se crea el cargo en Tesorería" state={state} />
          <SelectField name="categoryId" label="Categoría (opcional)" defaultValue={initial?.category_id ?? ""} options={[{ value: "", label: "Todas" }, ...categories]} />
        </div>
        <label className="flex items-start gap-4">
          <input type="checkbox" name="familiesCanEnter" defaultChecked={initial?.families_can_enter ?? true} className="mt-1 size-5 accent-foreground" />
          <span>
            <span className="block text-lg">Las familias pueden apuntar a sus jugadores</span>
            <span className="block text-sm text-muted-foreground">
              Mientras las inscripciones estén abiertas.{play === "doubles" ? " En parejas, el club completa la pareja." : ""}
            </span>
          </span>
        </label>
      </fieldset>

      <div className="grid gap-1">
        <Label htmlFor="description">Información para los jugadores (opcional)</Label>
        <Textarea id="description" name="description" rows={4} maxLength={2000} defaultValue={initial?.description ?? ""} placeholder="Normas, horarios, premios…" />
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton size="lg" pendingLabel="Guardando…">
          {initial ? "Guardar cambios" : "Crear torneo"}
        </SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function EntryForm({
  slug,
  tournamentId,
  players,
  doubles,
}: {
  slug: string;
  tournamentId: string;
  players: Option[];
  doubles: boolean;
}) {
  const [state, action] = useActionState(addEntry, null);
  const options = [{ value: "", label: "Elige…" }, ...players];
  return (
    <form action={action} className="grid gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_7rem_auto] md:items-end" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="tournamentId" value={tournamentId} />
      <SelectField name="playerId" label="Jugador" options={options} state={state} />
      {doubles ? <SelectField name="partnerId" label="Pareja" options={[{ value: "", label: "Más tarde" }, ...players]} state={state} /> : <span className="max-md:hidden" />}
      <TextField name="seed" label="Cabeza de serie" type="number" min={1} max={64} state={state} />
      <SubmitButton pendingLabel="Inscribiendo…">Inscribir</SubmitButton>
      <div className="md:col-span-4">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function EntryEdit({
  slug,
  tournamentId,
  entryId,
  partnerId,
  seed,
  players,
  doubles,
}: {
  slug: string;
  tournamentId: string;
  entryId: string;
  partnerId: string | null;
  seed: number | null;
  players: Option[];
  doubles: boolean;
}) {
  const [state, action] = useActionState(updateEntry, null);
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)}>
        {doubles && !partnerId ? "Poner pareja" : "Editar"}
      </Button>
    );
  return (
    <form action={action} className="flex w-full flex-wrap items-end gap-4">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="tournamentId" value={tournamentId} />
      <input type="hidden" name="entryId" value={entryId} />
      {doubles ? (
        <SelectField name="partnerId" label="Pareja" defaultValue={partnerId ?? ""} options={[{ value: "", label: "Sin pareja" }, ...players]} className="min-w-60 flex-1" state={state} />
      ) : null}
      <TextField name="seed" label="Cabeza de serie" type="number" min={1} max={64} defaultValue={seed ?? ""} className="w-32" state={state} />
      <SubmitButton size="sm" variant="outline" pendingLabel="…">
        Guardar
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function DrawButton({ slug, tournamentId, label }: { slug: string; tournamentId: string; label: string }) {
  const [state, action] = useActionState(makeDraw, null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-4">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="tournamentId" value={tournamentId} />
      <SubmitButton pendingLabel="Sorteando…">{label}</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function ResultForm({
  slug,
  tournamentId,
  matchId,
  americano,
  current,
  sideA,
  sideB,
}: {
  slug: string;
  tournamentId: string;
  matchId: string;
  americano: boolean;
  current: string;
  sideA: string;
  sideB: string;
}) {
  const [state, action] = useActionState(recordResult, null);
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)} aria-label={`${current ? "Cambiar resultado" : "Resultado"}: ${sideA} contra ${sideB}`}>
        {current ? "Cambiar" : "Resultado"}
      </Button>
    );
  return (
    <form action={action} className="grid w-full gap-3 rounded-xl p-4 ring-1 ring-border sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="tournamentId" value={tournamentId} />
      <input type="hidden" name="matchId" value={matchId} />
      <TextField
        name="score"
        label={americano ? `Juegos (${sideA} – ${sideB})` : `Sets (${sideA} – ${sideB})`}
        placeholder={americano ? "16-8" : "6-4 3-6 10-8"}
        defaultValue={current}
        autoFocus
        state={state}
      />
      {!americano ? (
        <SelectField
          name="walkover"
          label="O sin jugar"
          defaultValue=""
          options={[
            { value: "", label: "—" },
            { value: "a", label: `Gana ${sideA} (W.O.)` },
            { value: "b", label: `Gana ${sideB} (W.O.)` },
          ]}
        />
      ) : null}
      <SubmitButton size="sm" pendingLabel="Guardando…">
        Guardar
      </SubmitButton>
      <div className="sm:col-span-3">
        <FormMessage state={state} />
      </div>
    </form>
  );
}
