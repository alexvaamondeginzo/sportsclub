/**
 * Only same-site relative paths are accepted as "where to go after
 * login". Anything else (absolute URLs, protocol-relative //host,
 * backslash tricks) falls back, so a link cannot send people to
 * another website after they sign in (open redirect).
 */
export function safeNext(next: unknown, fallback = "/clubs"): string {
  if (typeof next !== "string" || next.length === 0 || next.length > 500) return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f]/.test(next) || next.includes("\\")) return fallback;
  try {
    const url = new URL(next, "https://example.invalid");
    if (url.origin !== "https://example.invalid") return fallback;
    const out = url.pathname + url.search + url.hash;
    // Normalising can turn "/.//evil.com" into "//evil.com": check the result too.
    if (!out.startsWith("/") || out.startsWith("//") || out.startsWith("/\\")) return fallback;
    return out;
  } catch {
    return fallback;
  }
}
