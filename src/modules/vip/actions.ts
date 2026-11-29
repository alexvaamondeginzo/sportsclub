"use server";

import { isBot, LOOKS_LIKE_A_BOT } from "@/core/security/anonymous";

import { createHmac } from "node:crypto";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/core/db/admin";
import { createClient } from "@/core/db/server";
import { sendEmails } from "@/core/email/send";
import { vipLeadEmail } from "@/core/email/templates";
import { publicEnv } from "@/core/env";
import { serverEnv } from "@/core/env.server";
import { fail, ok, type ActionResult } from "@/core/errors/result";
import { formToObject } from "@/lib/forms";
import { vipLeadSchema, whatsappLink, whatsappMessage, type VipLead } from "./lead";

/** A keyed hash of the visitor's address: enough to rate-limit, never the address itself. */
async function visitorHash(): Promise<string> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
  return createHmac("sha256", serverEnv().SUPABASE_SECRET_KEY).update(`vip:${ip}`).digest("hex").slice(0, 32);
}

const DONE = "Te escribimos pronto por WhatsApp.";

/** «MAGMA for VIP Clubs»: a club leaves its details from the public home. */
export async function submitVipLead(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const raw = formToObject(formData);
  // A filled honeypot is a bot: answer as if it worked and store nothing.
  if (raw.website) return ok(DONE);
  const parsed = vipLeadSchema.safeParse(raw);
  if (!parsed.success) return fail("Revisa los campos marcados.", z.flattenError(parsed.error).fieldErrors as Record<string, string[]>);
  const d = parsed.data;
  if (await isBot()) return fail(LOOKS_LIKE_A_BOT);
  const lead: VipLead = { clubName: d.clubName, sport: d.sport, city: d.city, contactName: d.contactName, email: d.email, phone: d.phone };

  const { error } = await createAdminClient().rpc("submit_vip_lead", {
    p_ip_hash: await visitorHash(),
    p_club_name: lead.clubName,
    p_sport: lead.sport,
    p_city: lead.city,
    p_contact_name: lead.contactName,
    p_email: lead.email,
    p_phone: lead.phone,
  });
  if (error) {
    if (error.code === "PT429") return fail("Ya nos han llegado varios mensajes desde aquí. Prueba otra vez dentro de un rato.");
    return fail("No se ha podido enviar. Prueba otra vez en unos minutos.");
  }
  after(() => notifyTeam(lead));
  return ok(DONE);
}

async function notifyTeam(lead: VipLead) {
  try {
    const mail = vipLeadEmail({
      ...lead,
      whatsappUrl: whatsappLink(lead),
      whatsappText: whatsappMessage(lead),
      consoleUrl: new URL("/platform", publicEnv().NEXT_PUBLIC_SITE_URL).toString(),
    });
    const res = await sendEmails([{ to: serverEnv().LEADS_EMAIL, replyTo: lead.email, ...mail }]);
    if (res.skipped) console.warn("vip lead stored; e-mail is not configured");
    else if (res.failed) console.error("vip lead e-mail failed");
  } catch (err) {
    console.error("vip lead e-mail failed", { error: err instanceof Error ? err.name : "unknown" });
  }
}

const statusSchema = z.object({ id: z.uuid(), status: z.enum(["new", "contacted", "won", "lost"]) });

/** Platform console: follow a request up (RLS lets only platform admins do it). */
export async function setVipLeadStatus(id: string, status: string): Promise<ActionResult> {
  const parsed = statusSchema.safeParse({ id, status });
  if (!parsed.success) return fail("Estado no válido.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("vip_leads").update({ status: parsed.data.status }).eq("id", parsed.data.id).select("id");
  if (error || !data?.length) return fail("No se ha podido guardar.");
  revalidatePath("/platform");
  return ok("Guardado.");
}
