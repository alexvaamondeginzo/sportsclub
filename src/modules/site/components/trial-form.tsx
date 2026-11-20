"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { submitTrialRequest } from "../actions";
import { dict, withLang, type Lang } from "../i18n";

type GroupOption = { id: string; label: string };

const input = "min-h-12 w-full rounded-xl border border-[#cfcfca] bg-[#fafaf9] px-4 text-base text-[#111] placeholder:text-[#8a8a8a] focus:border-[#111] focus:outline-none";

/** "Try a free session": works without an account. */
export function TrialForm({ slug, lang, groups, preselect }: { slug: string; lang: Lang; groups: GroupOption[]; preselect?: string }) {
  const t = dict(lang);
  const [state, action, pending] = useActionState(submitTrialRequest, null);
  // React clears a form after every submit; keeping the values here means a
  // family that forgot a field does not have to type everything again.
  const [values, setValues] = useState<Record<string, string>>({ groupId: preselect ?? "" });
  const [consent, setConsent] = useState(false);
  const field = (name: string) => ({
    name,
    value: values[name] ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setValues((v) => ({ ...v, [name]: e.target.value })),
  });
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
  // The optional block opens by itself when one of its fields needs fixing.
  const moreOpen = !!(errors?.birthYear || errors?.phone || errors?.guardianName || errors?.message);
  const described = (k: string) => (errors?.[k]?.[0] ? `trial-${k}-error` : undefined);

  return (
    <form
      className="grid gap-4"
      noValidate
      onSubmit={(e) => {
        // Submitting by hand skips React's automatic reset of the form.
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="lang" value={lang} />
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Web
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {/* Only what the club needs to answer; the rest, if they want, below. */}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-semibold">
          {t.formPlayer}
          <input {...field("playerName")} required autoComplete="off" className={input} aria-invalid={!!errors?.playerName} aria-describedby={described("playerName")} />
          {err("playerName")}
        </label>
        <label className="grid gap-1.5 text-sm font-semibold">
          {t.formEmail}
          <input {...field("email")} type="email" required autoComplete="email" className={input} aria-invalid={!!errors?.email} aria-describedby={described("email")} />
          {err("email")}
        </label>
      </div>
      {groups.length > 0 ? (
        <label className="grid gap-1.5 text-sm font-semibold">
          {t.formGroup}
          <select {...field("groupId")} className={input}>
            <option value="">{t.formAnyGroup}</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <details className="group rounded-xl border border-[#e2e2de] px-4" open={moreOpen}>
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
          {t.formMore}
          <span aria-hidden className="text-lg transition-transform group-open:rotate-45">+</span>
        </summary>
        <div className="grid gap-4 pb-4">
          <p className="text-sm text-[#5c5c5c]">{t.formMoreHint}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-semibold">
              {t.formBirthYear}
              <input {...field("birthYear")} inputMode="numeric" maxLength={4} placeholder="2017" className={input} aria-invalid={!!errors?.birthYear} aria-describedby={described("birthYear")} />
              {err("birthYear")}
            </label>
            <label className="grid gap-1.5 text-sm font-semibold">
              {t.formPhone}
              <input {...field("phone")} type="tel" autoComplete="tel" className={input} aria-invalid={!!errors?.phone} aria-describedby={described("phone")} />
              {err("phone")}
            </label>
          </div>
          <label className="grid gap-1.5 text-sm font-semibold">
            {t.formGuardian}
            <input {...field("guardianName")} autoComplete="name" className={input} />
          </label>
          <label className="grid gap-1.5 text-sm font-semibold">
            {t.formMessage}
            <textarea {...field("message")} rows={3} maxLength={1000} className={`${input} py-3`} />
          </label>
        </div>
      </details>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="consent" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[#111]" aria-invalid={!!errors?.consent} aria-describedby={described("consent")} />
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
      <Submit label={t.formSend} pendingLabel={t.formSending} pending={pending} />
    </form>
  );
}

function Submit({ label, pendingLabel, pending }: { label: string; pendingLabel: string; pending: boolean }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex min-h-[52px] items-center justify-center rounded-full bg-[var(--site-brand)] px-7 font-semibold text-white shadow-[0_12px_24px_-12px_var(--site-brand)] hover:brightness-110 disabled:opacity-60"
    >
      {pending ? pendingLabel : label}
    </button>
  );
}
