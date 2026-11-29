import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { after } from "next/server";
import { createClient } from "@/core/db/server";
import { sendEmails } from "@/core/email/send";
import { securityAlertEmail } from "@/core/email/templates";
import { serverEnv } from "@/core/env.server";
import { deviceLabel } from "./device-label";

const DEVICE_COOKIE = "magma_device";
const DEVICE_MAX_AGE = 60 * 60 * 24 * 400; // the longest a browser keeps a cookie

export { deviceLabel };

function whenText(): string {
  return new Intl.DateTimeFormat("es-ES", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Madrid" }).format(new Date());
}

/**
 * After a successful sign-in: remembers this browser and, if the account
 * already had others, e-mails the person (only once e-mail is set up).
 * Never blocks the sign-in.
 */
export async function noteSignIn(email: string | null | undefined): Promise<void> {
  try {
    const jar = await cookies();
    let id = jar.get(DEVICE_COOKIE)?.value;
    if (!id || !/^[a-f0-9]{32}$/.test(id)) {
      id = randomBytes(16).toString("hex");
      jar.set(DEVICE_COOKIE, id, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: DEVICE_MAX_AGE });
    }
    const hash = createHmac("sha256", serverEnv().SUPABASE_SECRET_KEY).update(`device:${id}`).digest("hex");
    const label = deviceLabel((await headers()).get("user-agent") ?? "");
    const supabase = await createClient();
    const { data } = await supabase.rpc("register_device", { p_device_hash: hash, p_label: label });
    if (data === "new" && email) {
      const mail = securityAlertEmail({ kind: "new_device", device: label, when: whenText() });
      after(() => sendEmails([{ to: email, ...mail }]).then(() => undefined));
    }
  } catch (e) {
    console.error("[devices]", e instanceof Error ? e.name : "error");
  }
}

/** After a password change. */
export async function notePasswordChange(email: string | null | undefined): Promise<void> {
  await noteSecurityChange(email, "password_changed");
}

/** After a security setting changes (password, second step): tells the owner by e-mail. */
export async function noteSecurityChange(email: string | null | undefined, kind: "password_changed" | "mfa_disabled"): Promise<void> {
  if (!email) return;
  try {
    const label = deviceLabel((await headers()).get("user-agent") ?? "");
    await sendEmails([{ to: email, ...securityAlertEmail({ kind, device: label, when: whenText() }) }]);
  } catch (e) {
    console.error("[devices]", e instanceof Error ? e.name : "error");
  }
}
