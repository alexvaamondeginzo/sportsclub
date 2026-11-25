import { consumeStream, createAgentUIStreamResponse, createIdGenerator, type UIMessage } from "ai";
import { connection } from "next/server";
import { createVolcanoAgent } from "@/modules/volcano/agent";
import { HISTORY_FOR_MODEL, volcanoConfigured, volcanoLimits } from "@/modules/volcano/config";
import { friendlyAiError } from "@/modules/volcano/errors";
import { chatTitle } from "@/modules/volcano/format";
import { resolveScope } from "@/modules/volcano/resolve";
import { volcanoRequestSchema } from "@/modules/volcano/schemas";
import { loadChat, saveChat } from "@/modules/volcano/store";

// A question with several lookups (calendar → weather → web) can take a while.
export const maxDuration = 60;

const text = (status: number, body: string) =>
  new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });

/**
 * Volcano's chat endpoint. The browser sends only the club it is on, the
 * conversation id and the new question; the history comes from the
 * database (so nobody can slip fake answers into it) and every lookup
 * runs with the person's own session.
 */
export async function POST(req: Request) {
  await connection();
  // Same-origin only: the chat lives in our own pages.
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) return text(403, "Origen no permitido.");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return text(400, "Petición no válida.");
  }
  const parsed = volcanoRequestSchema.safeParse(body);
  if (!parsed.success) return text(400, parsed.error.issues[0]?.message ?? "Petición no válida.");
  const { club, chatId, messageId, text: question } = parsed.data;

  const resolved = await resolveScope(club);
  if (!resolved.ok) return text(resolved.status, resolved.message);
  const { scope, clubId } = resolved;

  if (!volcanoConfigured()) {
    return text(503, "Volcano todavía no está conectado. El equipo de MAGMA lo activará muy pronto.");
  }

  // Limits per person: a short burst guard and the daily allowance. If the
  // counter itself fails, the message goes through (same rule as the rest of the app).
  const limits = volcanoLimits();
  const [burst, daily] = await Promise.all([
    scope.db.rpc("rate_limit", { p_action: "volcano_burst", p_max: limits.burst, p_window: limits.burstWindow }),
    scope.db.rpc("rate_limit", { p_action: "volcano", p_max: limits.daily, p_window: 86_400 }),
  ]);
  if (burst.error || daily.error) console.error("[volcano] rate limit", burst.error?.code, daily.error?.code);
  if (burst.data === false) return text(429, "Vas muy rápido. Espera un minuto y vuelve a preguntar.");
  if (daily.data === false) {
    return text(429, `Has llegado al máximo de ${limits.daily} mensajes de hoy. Mañana podrás seguir preguntando.`);
  }

  let previous: UIMessage[] = [];
  let title = chatTitle(question);
  try {
    const existing = await loadChat(scope.db, chatId);
    if (existing) {
      if (existing.clubId !== clubId) return text(409, "Esta conversación es de otro sitio. Empieza una nueva.");
      previous = existing.messages;
      title = existing.title;
    }
  } catch (e) {
    console.error("[volcano] load", e instanceof Error ? e.message : e);
    return text(500, "No he podido abrir la conversación. Inténtalo de nuevo.");
  }

  const userMessage: UIMessage = { id: messageId, role: "user", parts: [{ type: "text", text: question }] };
  const messages = [...previous.filter((m) => m.id !== messageId), userMessage];

  return createAgentUIStreamResponse({
    agent: createVolcanoAgent(scope),
    // The model gets the recent part of the conversation; all of it stays saved.
    uiMessages: messages.slice(-HISTORY_FOR_MODEL),
    originalMessages: messages,
    generateMessageId: createIdGenerator({ prefix: "vol", size: 16 }),
    sendSources: true,
    headers: { "cache-control": "no-store" },
    // Keep generating (and save the answer) even if the person closes the panel.
    consumeSseStream: consumeStream,
    onError: (error) => {
      console.error("[volcano] stream", error instanceof Error ? error.message : error);
      // Out of free credit, not connected, busy… said plainly.
      return friendlyAiError(error);
    },
    // Which model answered and how many tokens it used (no content): to keep an eye on cost.
    onStepEnd: ({ response, usage }) => {
      console.info("[volcano] step", response.modelId, `in=${usage.inputTokens ?? "?"}`, `out=${usage.outputTokens ?? "?"}`);
    },
    onEnd: async ({ messages: all }) => {
      try {
        await saveChat(scope.db, { id: chatId, clubId, title, messages: all });
      } catch (e) {
        console.error("[volcano] save", e instanceof Error ? e.message : e);
      }
    },
  });
}
