"use client";

import { useActionState, useMemo, useState } from "react";
import { FormMessage, SubmitButton, TextField } from "@/components/forms/form-controls";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { ActionResult } from "@/core/errors/result";
import { postAnnouncement } from "../actions";
import { AUDIENCE_ROLE_LABELS, AUDIENCE_ROLES } from "../audience";

type Option = { id: string; name: string };

export function ComposeForm({
  slug,
  canAll,
  groups,
  players,
  preselectedGroup,
  terms = { group: "Grupo", groups: "Grupos" },
}: {
  slug: string;
  /** comms.send.all: whole club and roles; otherwise only own groups and their players. */
  canAll: boolean;
  groups: Option[];
  players: Option[];
  preselectedGroup?: string;
  /** The club's words: «Equipo»/«Equipos» in team sports. */
  terms?: { group: string; groups: string };
}) {
  const [state, action] = useActionState(postAnnouncement, null);
  const [audience, setAudience] = useState<"club" | "some">(canAll && !preselectedGroup ? "club" : "some");
  const [body, setBody] = useState("");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return players.filter((p) => picked.has(p.id));
    return players.filter((p) => picked.has(p.id) || words.every((w) => p.name.toLowerCase().includes(w))).slice(0, 40);
  }, [players, q, picked]);
  const errors = state && !state.ok ? state.fieldErrors : undefined;

  return (
    <form action={action} className="grid max-w-4xl gap-10" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <TextField name="title" label="Título" placeholder="Ej.: Cambio de horario el viernes" maxLength={140} required state={state} />
      <div className="grid gap-1">
        <Label htmlFor="body">Aviso</Label>
        <Textarea
          id="body"
          name="body"
          rows={8}
          maxLength={5000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          aria-invalid={errors?.body ? true : undefined}
          placeholder="Escribe aquí el aviso. Los saltos de línea se respetan."
        />
        <p className="flex justify-between text-sm text-muted-foreground">
          <span className="text-destructive">{errors?.body?.[0]}</span>
          <span>{body.length}/5000</span>
        </p>
      </div>

      <fieldset className="grid gap-5">
        <legend className="display mb-4 text-3xl">Para quién</legend>
        {canAll ? (
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Destinatarios">
            {(
              [
                ["club", "Todo el club"],
                ["some", "Elegir destinatarios"],
              ] as const
            ).map(([v, label]) => (
              <label
                key={v}
                className={cn(
                  "display cursor-pointer px-4 py-2 text-xl has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-foreground",
                  audience === v ? "bg-foreground text-background" : "text-muted-foreground ring-1 ring-input hover:text-foreground",
                )}
              >
                <input type="radio" name="audience" value={v} checked={audience === v} onChange={() => setAudience(v)} className="sr-only" />
                {label}
              </label>
            ))}
          </div>
        ) : (
          <input type="hidden" name="audience" value="some" />
        )}
        {errors?.audience ? <p className="text-sm text-destructive">{errors.audience[0]}</p> : null}

        {audience === "some" ? (
          <div className="grid gap-8">
            {canAll ? (
              <div className="grid gap-3">
                <p className="text-sm text-muted-foreground">Por rol</p>
                <div className="flex flex-wrap gap-x-6 gap-y-3">
                  {AUDIENCE_ROLES.map((r) => (
                    <label key={r} className="flex cursor-pointer items-center gap-3">
                      <input type="checkbox" name="roles" value={r} className="size-5 accent-foreground" />
                      {AUDIENCE_ROLE_LABELS[r]}
                    </label>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="grid gap-3">
              <p className="text-sm text-muted-foreground">{canAll ? `Por ${terms.group.toLowerCase()} (sus entrenadores y las familias)` : `Tus ${terms.groups.toLowerCase()} (sus entrenadores y las familias)`}</p>
              {groups.length === 0 ? (
                <p className="text-muted-foreground">No hay {terms.groups.toLowerCase()}.</p>
              ) : (
                <div className="flex flex-wrap gap-x-6 gap-y-3">
                  {groups.map((g) => (
                    <label key={g.id} className="flex cursor-pointer items-center gap-3">
                      <input type="checkbox" name="groups" value={g.id} defaultChecked={g.id === preselectedGroup} className="size-5 accent-foreground" />
                      {g.name}
                    </label>
                  ))}
                </div>
              )}
            </div>
            <div className="grid gap-3">
              <p className="text-sm text-muted-foreground">Jugadores concretos (llega a su familia y a sus entrenadores)</p>
              <input value={q} onChange={(e) => setQ(e.target.value)} className="field h-11 max-w-md text-base" placeholder="Buscar jugador" aria-label="Buscar jugador" />
              {shown.length > 0 ? (
                <ul className="grid max-w-2xl border-t border-border sm:grid-cols-2">
                  {shown.map((p) => (
                    <li key={p.id} className="border-b border-border">
                      <label className="flex cursor-pointer items-center gap-3 py-2.5">
                        <input
                          type="checkbox"
                          name="players"
                          value={p.id}
                          checked={picked.has(p.id)}
                          onChange={(e) =>
                            setPicked((s) => {
                              const n = new Set(s);
                              if (e.target.checked) n.add(p.id);
                              else n.delete(p.id);
                              return n;
                            })
                          }
                          className="size-5 accent-foreground"
                        />
                        <span className="truncate">{p.name}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              ) : q ? (
                <p className="text-sm text-muted-foreground">Ningún jugador coincide.</p>
              ) : null}
            </div>
          </div>
        ) : null}
      </fieldset>

      <PollFields state={state} />

      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton size="lg" pendingLabel="Enviando…">
          Enviar aviso
        </SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

/** Optional poll: question, 2–10 options and how people answer. */
function PollFields({ state }: { state: ActionResult | null }) {
  const errors = state && !state.ok ? state.fieldErrors : undefined;
  const [on, setOn] = useState(false);
  const [options, setOptions] = useState(["", ""]);
  return (
    <fieldset className="grid gap-5">
      <legend className="display mb-4 text-3xl">Encuesta</legend>
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" name="poll" checked={on} onChange={(e) => setOn(e.target.checked)} className="mt-1 size-5 accent-foreground" />
        <span>
          <span className="block text-lg">Añadir una encuesta al aviso</span>
          <span className="block text-sm text-muted-foreground">Quien reciba el aviso podrá votar. Por ejemplo: qué día hacemos la cena, quién lleva coche o qué equipación preferís.</span>
        </span>
      </label>
      {on ? (
        <div className="grid gap-6 border-l-2 border-border pl-5">
          <TextField name="pollQuestion" label="Pregunta" placeholder="Ej.: ¿Qué día os viene mejor?" maxLength={200} required state={state} />
          <div className="grid gap-3">
            <p className="text-sm text-muted-foreground">Opciones</p>
            {options.map((value, i) => (
              <div key={i} className="flex items-center gap-3">
                <input
                  name="pollOptions"
                  value={value}
                  maxLength={100}
                  onChange={(e) => setOptions((o) => o.map((x, j) => (j === i ? e.target.value : x)))}
                  className="field h-11 max-w-md flex-1 text-base"
                  aria-label={`Opción ${i + 1}`}
                  placeholder={`Opción ${i + 1}`}
                />
                {options.length > 2 ? (
                  <button
                    type="button"
                    onClick={() => setOptions((o) => o.filter((_, j) => j !== i))}
                    className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                    aria-label={`Quitar la opción ${i + 1}`}
                  >
                    Quitar
                  </button>
                ) : null}
              </div>
            ))}
            {errors?.pollOptions ? <p className="text-sm text-destructive">{errors.pollOptions[0]}</p> : null}
            {options.length < 10 ? (
              <button type="button" onClick={() => setOptions((o) => [...o, ""])} className="justify-self-start text-sm underline underline-offset-4">
                Añadir opción
              </button>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-x-8 gap-y-3">
            <label className="flex cursor-pointer items-center gap-3">
              <input type="checkbox" name="pollMultiple" className="size-5 accent-foreground" />
              Se pueden elegir varias
            </label>
            <label className="flex cursor-pointer items-center gap-3">
              <input type="checkbox" name="pollNamed" className="size-5 accent-foreground" />
              Con nombres (verás quién ha votado qué)
            </label>
          </div>
          <TextField name="pollCloses" label="Se cierra el" type="date" optional className="w-48" />
          <p className="text-sm text-muted-foreground">Sin fecha, sigue abierta hasta que la cierres. Cada persona ve los resultados después de votar.</p>
        </div>
      ) : null}
    </fieldset>
  );
}
