"use client";

import { useActionState, useState } from "react";
import { FormMessage, SelectField, SubmitButton, TextField } from "@/components/forms/form-controls";
import { submitRegistration } from "../actions";
import { TEXTS, type Lang } from "../i18n";

const MUNICIPALITIES = ["Arrecife", "Haría", "San Bartolomé", "Teguise", "Tías", "Tinajo", "Yaiza"];

function Consent({
  name,
  info,
  requiredLabel,
  readMore,
  state,
}: {
  name: string;
  info: { title: string; summary: string; text: string; required: boolean };
  requiredLabel: string;
  readMore: string;
  state: Parameters<typeof FormMessage>[0]["state"];
}) {
  const errors = state && !state.ok ? state.fieldErrors?.[name] : undefined;
  return (
    <div className="grid gap-2 border-b border-border pb-4">
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          name={name}
          className="mt-1 size-5 shrink-0 accent-foreground"
          aria-invalid={errors ? true : undefined}
          aria-describedby={errors ? `${name}-error` : undefined}
        />
        <span>
          <span className="font-medium">{info.title}</span>
          {info.required ? <span className="text-sm text-muted-foreground"> · {requiredLabel}</span> : null}
          <span className="block text-sm text-muted-foreground">{info.summary}</span>
        </span>
      </label>
      <details className="pl-8 text-sm">
        <summary className="cursor-pointer text-muted-foreground underline underline-offset-4">{readMore}</summary>
        <p className="mt-2 leading-relaxed">{info.text}</p>
      </details>
      {errors ? (
        <p id={`${name}-error`} className="pl-8 text-sm text-destructive">
          {errors[0]}
        </p>
      ) : null}
    </div>
  );
}

/** The public registration form (Spanish or English). */
export function RegistrationForm({ slug, lang, groups }: { slug: string; lang: Lang; groups: { id: string; name: string }[] }) {
  const t = TEXTS[lang];
  const [state, action] = useActionState(submitRegistration, null);
  const [applicant, setApplicant] = useState<"guardian" | "self">("guardian");
  if (state?.ok) {
    return (
      <p role="status" className="panel p-6 text-lg">
        {state.message}
      </p>
    );
  }
  return (
    <form action={action} className="grid gap-8" noValidate lang={lang}>
      <FormMessage state={state} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="lang" value={lang} />
      {/* Honeypot: people never see it. */}
      <div aria-hidden className="absolute -left-[9999px] size-px overflow-hidden">
        <label>
          Website <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <fieldset className="grid gap-3">
        <legend className="display mb-2 text-2xl">{t.who}</legend>
        {(["guardian", "self"] as const).map((v) => (
          <label key={v} className="flex items-center gap-3">
            <input type="radio" name="applicant" value={v} checked={applicant === v} onChange={() => setApplicant(v)} className="size-5 accent-foreground" />
            {v === "guardian" ? t.whoGuardian : t.whoSelf}
          </label>
        ))}
      </fieldset>

      <fieldset className="grid gap-6">
        <legend className="display mb-2 text-2xl">{t.player}</legend>
        <TextField name="firstName" label={t.firstName} autoComplete="off" required state={state} />
        <TextField name="lastName" label={t.lastName} autoComplete="off" required state={state} />
        <TextField name="birthDate" label={t.birthDate} type="date" required state={state} />
        <SelectField
          name="sex"
          label={t.sex}
          optional
          options={Object.entries(t.sexOptions).map(([value, label]) => ({ value, label }))}
          state={state}
        />
        <TextField name="municipality" label={t.municipality} list="reg-municipios" optional state={state} />
        <datalist id="reg-municipios">
          {MUNICIPALITIES.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
        {groups.length > 0 ? (
          <SelectField
            name="groupId"
            label={t.group}
            optional
            options={[{ value: "", label: t.groupNone }, ...groups.map((g) => ({ value: g.id, label: g.name }))]}
            state={state}
          />
        ) : null}
      </fieldset>

      <fieldset className="grid gap-6">
        <legend className="display mb-2 text-2xl">{t.contact}</legend>
        <TextField name="contactName" label={applicant === "guardian" ? t.contactNameGuardian : t.contactNameSelf} autoComplete="name" required state={state} />
        {applicant === "guardian" ? (
          <SelectField
            name="relationship"
            label={t.relationship}
            options={Object.entries(t.relationshipOptions).map(([value, label]) => ({ value, label }))}
            state={state}
          />
        ) : null}
        <TextField name="contactEmail" label={t.email} type="email" autoComplete="email" hint={t.emailHint} required state={state} />
        <TextField name="contactPhone" label={t.phone} type="tel" autoComplete="tel" optional state={state} />
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="display mb-2 text-2xl">{t.consents}</legend>
        <Consent name="consentData" info={t.consentData} requiredLabel={t.required} readMore={t.readMore} state={state} />
        <Consent name="consentImage" info={t.consentImage} requiredLabel={t.required} readMore={t.readMore} state={state} />
        <Consent name="consentTravel" info={t.consentTravel} requiredLabel={t.required} readMore={t.readMore} state={state} />
      </fieldset>

      <TextField name="message" label={t.message} hint={t.messageHint} optional state={state} />

      <div>
        <SubmitButton pendingLabel={t.sending}>{t.submit}</SubmitButton>
      </div>
    </form>
  );
}
