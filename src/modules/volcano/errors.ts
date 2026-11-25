/**
 * Turns an AI provider failure into a sentence for the person. Pure (unit
 * tested). The AI SDK wraps errors (RetryError → lastError, cause…), so it
 * looks through the whole chain.
 */

type Shape = { name?: unknown; type?: unknown; statusCode?: unknown; message?: unknown; cause?: unknown; lastError?: unknown; errors?: unknown };

function chain(error: unknown): Shape[] {
  const out: Shape[] = [];
  const seen = new Set<unknown>();
  const stack = [error];
  while (stack.length && out.length < 20) {
    const e = stack.pop();
    if (!e || typeof e !== "object" || seen.has(e)) continue;
    seen.add(e);
    const s = e as Shape;
    out.push(s);
    stack.push(s.cause, s.lastError, ...(Array.isArray(s.errors) ? s.errors : []));
  }
  return out;
}

export type AiFailure = "quota" | "model_not_allowed" | "not_connected" | "busy" | "other";

export function classifyAiError(error: unknown): AiFailure {
  const links = chain(error);
  const text = links.map((e) => `${String(e.name ?? "")} ${String(e.type ?? "")} ${String(e.message ?? "")}`).join(" ").toLowerCase();
  const codes = links.map((e) => (typeof e.statusCode === "number" ? e.statusCode : 0));
  // Checked first: this message also talks about credits.
  if (/do not have access to this model|not available on the free tier|free tier users/.test(text)) return "model_not_allowed";
  if (/credit|quota|budget|insufficient|payment|billing|spend limit|cr[eé]dito/.test(text) || codes.includes(402)) return "quota";
  if (/authentication_error|authenticationerror|api key|oidc|unauthorized/.test(text) || codes.includes(401)) return "not_connected";
  if (/rate_limit|ratelimit|too many requests|overloaded/.test(text) || codes.includes(429) || codes.includes(529)) return "busy";
  if (/forbidden/.test(text) || codes.includes(403)) return "quota";
  return "other";
}

export function friendlyAiError(error: unknown): string {
  switch (classifyAiError(error)) {
    case "quota":
      return "Volcano ha agotado su cupo gratuito de este mes. Volverá a responder cuando se renueve, el mes que viene.";
    case "model_not_allowed":
      return "Volcano no puede usar su modelo de IA con el plan gratuito. El equipo de MAGMA lo está revisando.";
    case "not_connected":
      return "Volcano todavía no está conectado. El equipo de MAGMA lo activará muy pronto.";
    case "busy":
      return "Ahora mismo hay mucha gente preguntando. Espera un minuto y vuelve a intentarlo.";
    default:
      return "Volcano no ha podido responder ahora mismo. Vuelve a intentarlo en un momento.";
  }
}
