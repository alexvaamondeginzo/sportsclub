import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { TOO_MANY, allowAction } from "@/core/security/rate-limit";

/** "Download my data" (GDPR arts. 15 and 20): everything about the person, as JSON. */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return new Response("No has iniciado sesión.", { status: 401 });
  if (!(await allowAction("exportMyData"))) return new Response(TOO_MANY, { status: 429, headers: { "Retry-After": "3600" } });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("export_my_data");
  if (error) {
    console.error("[account/export]", error.code);
    return new Response("No hemos podido preparar tus datos. Vuelve a intentarlo.", { status: 500 });
  }
  const day = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="mis-datos-sportsclub-${day}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
