import "server-only";

/**
 * Volcano's settings. The model runs through Vercel AI Gateway: on Vercel
 * it authenticates by itself (OIDC); elsewhere it needs AI_GATEWAY_API_KEY.
 * Models and the daily limit can be changed with environment variables
 * without touching the code.
 */

/** Main model and, in order, the ones the Gateway tries if it fails. */
export function volcanoModels(): { main: string; fallbacks: string[] } {
  // Cheap models that handle a club's questions, cheapest first. On the Gateway's free
  // credit only some models are allowed: a refused one makes the Gateway try the next,
  // so the first free one answers. (Google, OpenAI and Mistral only: providers that
  // do not train on the data.)
  const main = process.env.VOLCANO_MODEL?.trim() || "google/gemini-2.5-flash-lite";
  const fallbacks = (
    process.env.VOLCANO_FALLBACK_MODELS ??
    "google/gemini-3.1-flash-lite,openai/gpt-5-nano,openai/gpt-4.1-nano,openai/gpt-4o-mini,mistral/ministral-8b,mistral/mistral-small,google/gemini-2.5-flash,openai/gpt-5-mini"
  )
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s && s !== main);
  return { main, fallbacks };
}

/** Messages per person and day (UTC day), and the short burst guard. */
export function volcanoLimits(): { daily: number; burst: number; burstWindow: number } {
  const daily = Number.parseInt(process.env.VOLCANO_DAILY_LIMIT ?? "", 10);
  // 15 a day per person: plenty for real use, and nobody eats the club's free credit alone.
  return { daily: Number.isFinite(daily) && daily >= 1 && daily <= 10000 ? daily : 15, burst: 6, burstWindow: 60 };
}

/** Is there a way to reach the AI Gateway? (key, or Vercel's OIDC token at runtime) */
export function volcanoConfigured(): boolean {
  return Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN || process.env.VERCEL === "1");
}

/** Web search (Parallel, free «fast» mode, through the Gateway). On by default; VOLCANO_WEB_SEARCH=off turns it off. */
export function webSearchEnabled(): boolean {
  return (process.env.VOLCANO_WEB_SEARCH ?? "on").toLowerCase() !== "off";
}

/** How much of a conversation is sent back to the model (the rest stays saved and visible). */
export const HISTORY_FOR_MODEL = 12;

/** A question can be long, not a book. */
export const MAX_QUESTION_CHARS = 2000;
