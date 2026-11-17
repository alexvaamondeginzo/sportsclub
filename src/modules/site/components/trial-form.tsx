"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { submitTrialRequest } from "../actions";
import { dict, withLang, type Lang } from "../i18n";

type GroupOption = { id: string; label: string };

const input = "min-h-12 w-full rounded-xl border border-[#cfcfca] bg-[#fafaf9] px-4 text-base text-[#111] placeholder:text-[#8a8a8a] focus:border-[#111] focus:outline-none";

/** "Try a free session": works without an account. */
export function TrialForm({ slug, lang, groups, preselect }: { slug: string; lang: Lang; groups: GroupOption[]; preselect?: string }) {
  const t = dict(lang);
  const [state, action] = useActionState(submitTrialRequest, null);
  const errors = state && !state.ok ? state.fieldErrors : undefined;
  if (state?.ok) {
    return (
      <div role="status" className="grid gap-3 rounded-2xl bg-[#e3f4ec] p-6 text-[#0a5c3b]">
        <p className="display text-2xl">{state.data?.waitlisted ? (lang === "en" ? "On the waiting list" : "En lista de espera") : lang === "en" ? "Request sent" : "Solicitud enviada"}</p>
        <p>{state.message}</p>
      </div>
    );
  }
  const err = (k: string) =>
    errors?.[k]?.[0] ? (
      <span id={`trial-${k}-error`} className="text-sm font-medium text-[#b42318]">
        {errors[k]![0]}
      </span>
    ) : null;
  const described = (k: string) => (errors?.[k]?.[0] ? `trial-${k}-error` : undefined);

  return (
    <form action={action} className="grid gap-4" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="lang" value={lang} />
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Web
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-semibold">
          {t.formPlayer}
          <input name="playerName" required autoComplete="off" className={input} aria-invalid={!!errors?.playerName} aria-describedby={described("playerName")} />
          {err("playerName")}
        </label>
        <label className="grid gap-1.5 text-sm font-semibold">
          {t.formBirthYear}
          <input name="birthYear" inputMode="numeric" maxLength={4} placeholder="2017" className={input} aria-invalid={!!errors?.birthYear} aria-describedby={described("birthYear")} />
          {err("birthYear")}
        </label>
      </div>
      {groups.length > 0 ? (
        <label className="grid gap-1.5 text-sm font-semibold">
          {t.formGroup}
          <select name="groupId" defaultValue={preselect ?? ""} className={input}>
            <option value="">{t.formAnyGroup}</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <label className="grid gap-1.5 text-sm font-semibold">
        {t.formGuardian}
        <input name="guardianName" autoComplete="name" className={input} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-semibold">
          {t.formEmail}
          <input name="email" type="email" required autoComplete="email" className={input} aria-invalid={!!errors?.email} aria-describedby={described("email")} />
          {err("email")}
        </label>
        <label className="grid gap-1.5 text-sm font-semibold">
          {t.formPhone}
          <input name="phone" type="tel" autoComplete="tel" className={input} aria-invalid={!!errors?.phone} aria-describedby={described("phone")} />
          {err("phone")}
        </label>
      </div>
      <label className="grid gap-1.5 text-sm font-semibold">
        {t.formMessage}
        <textarea name="message" rows={3} maxLength={1000} className={`${input} py-3`} />
      </label>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="consent" className="mt-0.5 size-5 shrink-0 accent-[#111]" aria-invalid={!!errors?.consent} aria-describedby={described("consent")} />
        <span>
          {t.formConsent}{" "}
          <Link href={withLang(`/club/${slug}/privacidad`, lang)} className="font-semibold underline underline-offset-4">
            {t.legalPrivacy}
          </Link>
          {err("consent") ? <span className="mt-1 block">{err("consent")}</span> : null}
        </span>
      </label>
      {state && !state.ok ? (
        <p role="alert" className="font-medium text-[#b42318]">
          {state.error}
        </p>
      ) : null}
      <Submit label={t.formSend} pending={t.formSending} />
    </form>
  );
}

function Submit({ label, pending }: { label: string; pending: string }) {
  const s = useFormStatus();
  return (
    <button
      type="submit"
      disabled={s.pending}
      className="inline-flex min-h-[52px] items-center justify-center rounded-full bg-[var(--site-brand)] px-7 font-semibold text-white shadow-[0_12px_24px_-12px_var(--site-brand)] hover:brightness-110 disabled:opacity-60"
    >
      {s.pending ? pending : label}
    </button>
  );
}
