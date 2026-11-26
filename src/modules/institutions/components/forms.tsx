"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { CopyField } from "@/components/forms/copy-field";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/core/errors/result";
import { SPORTS, SPORT_TERMS } from "@/core/sports";
import { slugify } from "@/lib/text";
import {
  acceptInstitutionInvitation,
  addCompetition,
  addMatch,
  addSlot,
  addSpace,
  createInstitution,
  enterTeam,
  inviteSchoolContact,
  inviteToInstitution,
  linkInstitution,
  saveEdition,
  saveFacility,
  saveResult,
  saveSchool,
} from "../actions";
import {
  GENDERS,
  GENDER_LABELS,
  INSTITUTION_KINDS,
  INSTITUTION_KIND_LABELS,
  LANZAROTE_MUNICIPALITIES,
  SCHOOL_CATEGORIES,
  SCHOOL_CATEGORY_LABELS,
  SCHOOL_KINDS,
  SCHOOL_KIND_LABELS,
  WEEKDAYS,
  WEEKDAY_LABELS,
} from "../catalog";

type Action<T = undefined> = (prev: ActionResult<T> | null, fd: FormData) => Promise<ActionResult<T>>;
type Fields = Record<string, string>;

function Hidden({ fields }: { fields: Fields }) {
  return (
    <>
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
    </>
  );
}

/** Clears the form after a successful save. */
function useResetOnOk(state: ActionResult<unknown> | null) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return ref;
}

/** One button that runs an action; destructive ones ask first, in the page. */
export function ActionButton({
  action,
  fields,
  label,
  pendingLabel,
  confirm,
  variant = "outline",
  size = "sm",
}: {
  action: Action;
  fields: Fields;
  label: string;
  pendingLabel?: string;
  confirm?: string;
  variant?: "outline" | "destructive" | "default";
  size?: "sm" | "default";
}) {
  const [state, run] = useActionState(action, null);
  const [asking, setAsking] = useState(false);
  if (confirm && !asking) {
    return (
      <div className="grid gap-2">
        <FormMessage state={state} />
        <div>
          <Button type="button" variant={variant} size={size} onClick={() => setAsking(true)}>
            {label}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <form action={run} className="grid gap-2">
      <FormMessage state={state} />
      <Hidden fields={fields} />
      {confirm ? <p className="text-sm">{confirm}</p> : null}
      <div className="flex flex-wrap gap-2">
        <SubmitButton variant={variant} size={size} pendingLabel={pendingLabel ?? "Un momento…"}>
          {confirm ? `Sí, ${label.toLowerCase()}` : label}
        </SubmitButton>
        {confirm ? (
          <Button type="button" variant="ghost" size={size} onClick={() => setAsking(false)}>
            No
          </Button>
        ) : null}
      </div>
    </form>
  );
}

function InviteLink({ state, note }: { state: ActionResult<{ inviteUrl: string }> | null; note: string }) {
  if (!state?.ok || !state.data) return null;
  return (
    <div className="grid gap-2">
      <CopyField label="Enlace de invitación" value={state.data.inviteUrl} />
      <p className="text-sm text-muted-foreground">{note}</p>
    </div>
  );
}

// ------------------------------------------------------------------ platform

export function CreateInstitutionForm() {
  const [state, action] = useActionState(createInstitution, null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [touched, setTouched] = useState(false);
  if (state?.ok && state.data) {
    return (
      <div className="grid gap-4">
        <FormMessage state={state} />
        <InviteLink state={state} note="Solo se muestra ahora. La persona invitada tiene que entrar o registrarse con ese mismo correo. Caduca en 14 días." />
      </div>
    );
  }
  return (
    <form action={action} className="grid gap-7" noValidate>
      <FormMessage state={state} />
      <TextField
        name="name"
        label="Nombre de la institución"
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          if (!touched) setSlug(slugify(e.target.value));
        }}
        required
        state={state}
      />
      <TextField
        name="slug"
        label="Identificador"
        value={slug}
        onChange={(e) => {
          setTouched(true);
          setSlug(e.target.value.toLowerCase());
        }}
        hint={<>Su zona estará en /institucion/{slug || "direccion"}</>}
        required
        state={state}
      />
      <SelectField name="kind" label="Tipo" options={INSTITUTION_KINDS.map((k) => ({ value: k, label: INSTITUTION_KIND_LABELS[k] }))} state={state} />
      <TextField name="adminEmail" label="Correo de la primera persona administradora" type="email" autoComplete="off" required state={state} />
      <TextField
        name="subsidyKeyword"
        label="Palabra de sus subvenciones"
        optional
        hint="Los gastos que los clubes imputen a una subvención que contenga esta palabra (por ejemplo «Cabildo») salen en su panel."
        state={state}
      />
      <div>
        <SubmitButton pendingLabel="Creando…">Dar de alta la institución</SubmitButton>
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ invitations

export function AcceptInstitutionInvitationForm({ token, placeName }: { token: string; placeName: string }) {
  const [state, action] = useActionState(acceptInstitutionInvitation, null);
  return (
    <form action={action} className="grid gap-4">
      <FormMessage state={state} />
      <input type="hidden" name="token" value={token} />
      <div>
        <SubmitButton pendingLabel="Entrando…">Entrar en {placeName}</SubmitButton>
      </div>
    </form>
  );
}

export function TeamInviteForm({ slug }: { slug: string }) {
  const [state, action] = useActionState(inviteToInstitution, null);
  const ref = useResetOnOk(state);
  return (
    <div className="grid gap-6">
      <form ref={ref} action={action} className="grid max-w-2xl gap-6" noValidate>
        <FormMessage state={state} />
        <input type="hidden" name="slug" value={slug} />
        <div className="grid gap-6 sm:grid-cols-[1fr_14rem]">
          <TextField name="email" label="Correo" type="email" autoComplete="off" required state={state} />
          <SelectField
            name="role"
            label="Papel"
            options={[
              { value: "staff", label: "Personal técnico" },
              { value: "admin", label: "Administración" },
            ]}
            state={state}
          />
        </div>
        <div>
          <SubmitButton pendingLabel="Invitando…">Invitar al equipo</SubmitButton>
        </div>
      </form>
      <InviteLink state={state} note="Si no le llega el correo, copia el enlace y envíaselo. Caduca en 14 días." />
    </div>
  );
}

// ------------------------------------------------------------------ schools

export function SchoolForm({
  slug,
  school,
}: {
  slug: string;
  school?: { id: string; name: string; municipality: string | null; kind: string; code: string | null };
}) {
  const [state, action] = useActionState(saveSchool, null);
  const ref = useResetOnOk(school ? null : state);
  return (
    <form ref={ref} action={action} className="grid max-w-3xl gap-6" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="slug" value={slug} />
      {school ? <input type="hidden" name="schoolId" value={school.id} /> : null}
      <TextField name="name" label="Nombre del centro" defaultValue={school?.name} required state={state} />
      <div className="grid gap-6 sm:grid-cols-3">
        <TextField name="municipality" label="Municipio" list="municipios" optional defaultValue={school?.municipality ?? ""} state={state} />
        <SelectField
          name="kind"
          label="Titularidad"
          defaultValue={school?.kind ?? "public"}
          options={SCHOOL_KINDS.map((k) => ({ value: k, label: SCHOOL_KIND_LABELS[k] }))}
          state={state}
        />
        <TextField name="code" label="Código del centro" optional defaultValue={school?.code ?? ""} state={state} />
      </div>
      <datalist id="municipios">
        {LANZAROTE_MUNICIPALITIES.map((m) => (
          <option key={m} value={m} />
        ))}
      </datalist>
      <div>
        <SubmitButton pendingLabel="Guardando…">{school ? "Guardar centro" : "Añadir centro"}</SubmitButton>
      </div>
    </form>
  );
}

export function SchoolInviteForm({ slug, schoolId, schoolName }: { slug: string; schoolId: string; schoolName: string }) {
  const [state, action] = useActionState(inviteSchoolContact, null);
  const ref = useResetOnOk(state);
  return (
    <div className="grid gap-4">
      <form ref={ref} action={action} className="flex flex-wrap items-end gap-4" noValidate>
        <input type="hidden" name="slug" value={slug} />
        <input type="hidden" name="schoolId" value={schoolId} />
        <TextField
          name="email"
          label={`Correo del responsable de ${schoolName}`}
          type="email"
          autoComplete="off"
          required
          state={state}
          className="min-w-64 flex-1"
        />
        <SubmitButton size="sm" pendingLabel="Invitando…">
          Dar acceso
        </SubmitButton>
      </form>
      <FormMessage state={state} />
      <InviteLink state={state} note="El profesorado entra con este enlace para inscribir equipos. Caduca en 14 días." />
    </div>
  );
}

// ------------------------------------------------------------------ facilities

export function FacilityForm({
  slug,
  facility,
}: {
  slug: string;
  facility?: { id: string; name: string; address: string | null; municipality: string | null; opens_at: string; closes_at: string };
}) {
  const [state, action] = useActionState(saveFacility, null);
  const ref = useResetOnOk(facility ? null : state);
  return (
    <form ref={ref} action={action} className="grid max-w-3xl gap-6" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="slug" value={slug} />
      {facility ? <input type="hidden" name="facilityId" value={facility.id} /> : null}
      <TextField name="name" label="Nombre de la instalación" defaultValue={facility?.name} required state={state} />
      <div className="grid gap-6 sm:grid-cols-2">
        <TextField name="address" label="Dirección" optional defaultValue={facility?.address ?? ""} state={state} />
        <TextField name="municipality" label="Municipio" list="municipios-f" optional defaultValue={facility?.municipality ?? ""} state={state} />
      </div>
      <datalist id="municipios-f">
        {LANZAROTE_MUNICIPALITIES.map((m) => (
          <option key={m} value={m} />
        ))}
      </datalist>
      <div className="grid gap-6 sm:grid-cols-2">
        <TextField name="opensAt" label="Abre a las" type="time" defaultValue={facility?.opens_at.slice(0, 5) ?? "08:00"} required state={state} />
        <TextField name="closesAt" label="Cierra a las" type="time" defaultValue={facility?.closes_at.slice(0, 5) ?? "23:00"} required state={state} />
      </div>
      <div>
        <SubmitButton pendingLabel="Guardando…">{facility ? "Guardar instalación" : "Añadir instalación"}</SubmitButton>
      </div>
    </form>
  );
}

export function SpaceForm({ slug, facilityId }: { slug: string; facilityId: string }) {
  const [state, action] = useActionState(addSpace, null);
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={action} className="grid gap-3" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="facilityId" value={facilityId} />
      <div className="flex flex-wrap items-end gap-4">
        <TextField name="name" label="Nuevo espacio" placeholder="Pista 1, Campo, Calle 3…" required state={state} className="min-w-56 flex-1" />
        <SubmitButton size="sm" pendingLabel="Añadiendo…">
          Añadir espacio
        </SubmitButton>
      </div>
    </form>
  );
}

export function SlotForm({
  slug,
  facilityId,
  spaces,
  clubs,
  today,
  opensAt,
  closesAt,
}: {
  slug: string;
  facilityId: string;
  spaces: { id: string; name: string }[];
  clubs: { id: string; name: string }[];
  today: string;
  opensAt: string;
  closesAt: string;
}) {
  const [state, action] = useActionState(addSlot, null);
  const [assignee, setAssignee] = useState(clubs[0]?.id ?? "otro");
  return (
    <form action={action} className="grid max-w-4xl gap-6" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="facilityId" value={facilityId} />
      <div className="grid gap-6 sm:grid-cols-2">
        <SelectField name="spaceId" label="Espacio" options={spaces.map((s) => ({ value: s.id, label: s.name }))} state={state} />
        <SelectField
          name="assignee"
          label="Para"
          value={assignee}
          onChange={(e) => setAssignee(e.target.value)}
          options={[...clubs.map((c) => ({ value: c.id, label: c.name })), { value: "otro", label: "Otro uso (mantenimiento, escolares…)" }]}
          state={state}
        />
      </div>
      {assignee === "otro" ? <TextField name="label" label="Para qué es" placeholder="Mantenimiento, Juegos Escolares…" required state={state} /> : null}
      <div className="grid gap-6 sm:grid-cols-3">
        <SelectField name="weekday" label="Día" options={WEEKDAYS.map((d) => ({ value: String(d), label: WEEKDAY_LABELS[d] }))} state={state} />
        <TextField name="startsAt" label="De" type="time" min={opensAt} max={closesAt} required state={state} />
        <TextField name="endsAt" label="A" type="time" min={opensAt} max={closesAt} required state={state} />
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <TextField name="validFrom" label="Desde el" type="date" defaultValue={today} required state={state} />
        <TextField name="validTo" label="Hasta el" type="date" optional hint="Vacío: hasta nuevo aviso." state={state} />
      </div>
      <TextField name="notes" label="Nota" optional state={state} />
      <p className="text-sm text-muted-foreground">
        Horario de la instalación: de {opensAt} a {closesAt}. Una franja nunca se solapa con otra del mismo espacio.
      </p>
      <div>
        <SubmitButton pendingLabel="Asignando…">Asignar franja</SubmitButton>
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ school games

export function EditionForm({
  slug,
  edition,
}: {
  slug: string;
  edition?: { id: string; name: string; starts_on: string; ends_on: string; registration_closes_on: string; notes: string | null };
}) {
  const [state, action] = useActionState(saveEdition, null);
  return (
    <form action={action} className="grid max-w-3xl gap-6" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="slug" value={slug} />
      {edition ? <input type="hidden" name="editionId" value={edition.id} /> : null}
      <TextField name="name" label="Nombre de la edición" placeholder="Juegos Escolares 2026/27" defaultValue={edition?.name} required state={state} />
      <div className="grid gap-6 sm:grid-cols-3">
        <TextField name="startsOn" label="Empieza el" type="date" defaultValue={edition?.starts_on} required state={state} />
        <TextField name="endsOn" label="Termina el" type="date" defaultValue={edition?.ends_on} required state={state} />
        <TextField name="registrationClosesOn" label="Inscripción hasta el" type="date" defaultValue={edition?.registration_closes_on} required state={state} />
      </div>
      <TextField name="notes" label="Información para los centros" optional defaultValue={edition?.notes ?? ""} state={state} />
      <div>
        <SubmitButton pendingLabel="Guardando…">{edition ? "Guardar edición" : "Crear edición"}</SubmitButton>
      </div>
    </form>
  );
}

export function CompetitionForm({ slug, editionId }: { slug: string; editionId: string }) {
  const [state, action] = useActionState(addCompetition, null);
  return (
    <form action={action} className="grid max-w-4xl gap-6" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="editionId" value={editionId} />
      <div className="grid gap-6 sm:grid-cols-3">
        <SelectField name="sport" label="Deporte" options={SPORTS.map((s) => ({ value: s, label: SPORT_TERMS[s].label }))} state={state} />
        <SelectField name="category" label="Categoría" defaultValue="alevin" options={SCHOOL_CATEGORIES.map((c) => ({ value: c, label: SCHOOL_CATEGORY_LABELS[c] }))} state={state} />
        <SelectField name="gender" label="Modalidad" options={GENDERS.map((g) => ({ value: g, label: GENDER_LABELS[g] }))} state={state} />
      </div>
      <div>
        <SubmitButton pendingLabel="Añadiendo…">Añadir competición</SubmitButton>
      </div>
    </form>
  );
}

export function MatchForm({
  slug,
  editionId,
  competitionId,
  teams,
  spaces,
  nextRound,
}: {
  slug: string;
  editionId: string;
  competitionId: string;
  teams: { id: string; name: string }[];
  spaces: { id: string; label: string }[];
  nextRound: number;
}) {
  const [state, action] = useActionState(addMatch, null);
  const options = teams.map((t) => ({ value: t.id, label: t.name }));
  return (
    <form action={action} className="grid max-w-4xl gap-6" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="editionId" value={editionId} />
      <input type="hidden" name="competitionId" value={competitionId} />
      <div className="grid gap-6 sm:grid-cols-[8rem_1fr_1fr]">
        <TextField name="round" label="Jornada" type="number" min={1} max={99} defaultValue={String(nextRound)} required state={state} />
        <SelectField name="homeTeam" label="Local" options={options} state={state} />
        <SelectField name="awayTeam" label="Visitante" defaultValue={teams[1]?.id} options={options} state={state} />
      </div>
      <div className="grid gap-6 sm:grid-cols-3">
        <TextField name="date" label="Día" type="date" optional state={state} />
        <TextField name="time" label="Hora" type="time" optional state={state} />
        {spaces.length > 0 ? (
          <SelectField name="spaceId" label="Instalación" options={[{ value: "", label: "Otra (escríbela abajo)" }, ...spaces.map((s) => ({ value: s.id, label: s.label }))]} state={state} />
        ) : null}
      </div>
      <TextField name="place" label="Lugar" optional hint="Si no es una de vuestras instalaciones." state={state} />
      <div>
        <SubmitButton pendingLabel="Añadiendo…">Añadir partido</SubmitButton>
      </div>
    </form>
  );
}

export function ResultForm({
  slug,
  editionId,
  competitionId,
  matchId,
  home,
  away,
  homeScore,
  awayScore,
}: {
  slug: string;
  editionId: string;
  competitionId: string;
  matchId: string;
  home: string;
  away: string;
  homeScore: number | null;
  awayScore: number | null;
}) {
  const [state, action] = useActionState(saveResult, null);
  return (
    <form action={action} className="grid gap-2" noValidate>
      <FormMessage state={state} />
      <Hidden fields={{ slug, editionId, competitionId, matchId }} />
      <div className="flex flex-wrap items-end gap-3">
        <TextField name="homeScore" label={`Goles o puntos de ${home}`} type="number" min={0} max={999} defaultValue={homeScore ?? ""} required state={state} className="w-40" />
        <TextField name="awayScore" label={`Goles o puntos de ${away}`} type="number" min={0} max={999} defaultValue={awayScore ?? ""} required state={state} className="w-40" />
        <SubmitButton size="sm" pendingLabel="Guardando…">
          Guardar resultado
        </SubmitButton>
      </div>
    </form>
  );
}

export function EnterTeamForm({ competitionId, entrant, defaultName }: { competitionId: string; entrant: string; defaultName: string }) {
  const [state, action] = useActionState(enterTeam, null);
  return (
    <form action={action} className="grid max-w-3xl gap-6" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="competitionId" value={competitionId} />
      <input type="hidden" name="entrant" value={entrant} />
      <TextField name="name" label="Nombre del equipo" defaultValue={defaultName} required state={state} />
      <div className="grid gap-6 sm:grid-cols-2">
        <TextField name="femaleCount" label="Chicas" type="number" min={0} max={60} defaultValue="0" required state={state} />
        <TextField name="maleCount" label="Chicos" type="number" min={0} max={60} defaultValue="0" required state={state} />
      </div>
      <p className="text-sm text-muted-foreground">
        Solo se piden cuántos son. La relación con los nombres del alumnado la guarda el centro o el club, no se sube aquí.
      </p>
      <div>
        <SubmitButton pendingLabel="Inscribiendo…">Inscribir equipo</SubmitButton>
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ club side

export function LinkInstitutionForm({ slug, institutions }: { slug: string; institutions: { id: string; label: string }[] }) {
  const [state, action] = useActionState(linkInstitution, null);
  if (institutions.length === 0) {
    return (
      <div className="grid gap-4">
        <FormMessage state={state} />
        <p className="text-muted-foreground">No hay más instituciones con las que vincular el club.</p>
      </div>
    );
  }
  return (
    <form action={action} className="grid max-w-2xl gap-6" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="slug" value={slug} />
      <SelectField name="institutionId" label="Institución" options={institutions.map((i) => ({ value: i.id, label: i.label }))} state={state} />
      <p className="text-sm text-muted-foreground">
        Al vincular, la institución verá cifras del club (cuántos deportistas por sexo, edad y municipio, actividad, entrenadores con certificado,
        y los gastos que imputéis a sus subvenciones). Nunca ve nombres ni fichas. Podrá asignaros horarios en sus instalaciones e invitaros a
        los Juegos Escolares. Podéis desvincular cuando queráis.
      </p>
      <div>
        <SubmitButton pendingLabel="Vinculando…">Vincular el club</SubmitButton>
      </div>
    </form>
  );
}
