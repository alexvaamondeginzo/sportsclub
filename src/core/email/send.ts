import "server-only";
import { serverEnv } from "@/core/env.server";

/**
 * E-mail through Resend's HTTP API (no SDK: one POST is all we need).
 * When RESEND_API_KEY or EMAIL_FROM is missing, nothing is sent and the
 * app keeps working as before (invitation links are copied by hand).
 * Logs never include addresses or message content.
 */
export type Email = {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Same key = Resend sends it once, even if we retry. */
  idempotencyKey?: string;
  /** Where «Reply» goes (e.g. the club that filled in a form). */
  replyTo?: string;
};

export type SendResult = { sent: number; skipped: "not_configured" | null; failed: number };

const API = "https://api.resend.com";
const SENDER = /^(?:[^<>@]*<[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+>|[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+)$/;
const BATCH = 100; // Resend's batch limit

export function emailConfigured(): boolean {
  try {
    const env = serverEnv();
    return !!env.RESEND_API_KEY && !!env.EMAIL_FROM && SENDER.test(env.EMAIL_FROM.trim());
  } catch {
    return false;
  }
}

export async function sendEmails(emails: Email[], fetcher: typeof fetch = fetch): Promise<SendResult> {
  if (emails.length === 0) return { sent: 0, skipped: null, failed: 0 };
  if (!emailConfigured()) return { sent: 0, skipped: "not_configured", failed: 0 };
  const { RESEND_API_KEY } = serverEnv();
  const EMAIL_FROM = serverEnv().EMAIL_FROM!.trim();

  let sent = 0;
  let failed = 0;
  for (let i = 0; i < emails.length; i += BATCH) {
    const chunk = emails.slice(i, i + BATCH);
    const single = chunk.length === 1;
    const headers: Record<string, string> = {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    };
    const key = single ? chunk[0].idempotencyKey : chunk[0].idempotencyKey && `${chunk[0].idempotencyKey}:${i / BATCH}`;
    if (key) headers["Idempotency-Key"] = key.slice(0, 256);
    const body = chunk.map((e) => ({ from: EMAIL_FROM, to: [e.to], subject: e.subject, html: e.html, text: e.text, ...(e.replyTo ? { reply_to: e.replyTo } : {}) }));
    try {
      const res = await fetcher(`${API}/emails${single ? "" : "/batch"}`, {
        method: "POST",
        headers,
        body: JSON.stringify(single ? body[0] : body),
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) sent += chunk.length;
      else {
        failed += chunk.length;
        console.error("email send failed", { status: res.status, count: chunk.length });
      }
    } catch (err) {
      failed += chunk.length;
      console.error("email send failed", { error: err instanceof Error ? err.name : "unknown", count: chunk.length });
    }
  }
  return { sent, skipped: null, failed };
}
