import type { NextConfig } from "next";

/**
 * Content Security Policy.
 *
 * Nonce-based CSP is incompatible with Partial Prerendering (Cache
 * Components): the static shell is built before any request, so it cannot
 * carry a nonce (see the Next.js CSP guide). We keep PPR and use a fixed
 * policy that is strict everywhere else:
 *  - scripts, styles, fonts and frames only from this site (inline allowed,
 *    as Next.js needs it without nonces); XSS is prevented at the source:
 *    React escapes all output and the only raw HTML is BrandStyleTag, which
 *    only lets #rrggbb colours through;
 *  - network calls only to this site and our Supabase project, so injected
 *    code could not send data anywhere else;
 *  - images only from this site and our Supabase Storage (club logos);
 *  - no plugins, no <base> rewriting, forms only post here, never framed.
 */
function contentSecurityPolicy(): string {
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : null;
  const http = supabase ? `${supabase.protocol}//${supabase.host}` : "";
  const ws = supabase ? `${supabase.protocol === "https:" ? "wss:" : "ws:"}//${supabase.host}` : "";
  const dev = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${http}`.trim(),
    "font-src 'self'",
    `connect-src 'self' ${http} ${ws}`.trim(),
    "frame-src 'none'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    // Not against a local Supabase over plain HTTP (tests); production is HTTPS.
    ...(!dev && supabase?.protocol === "https:" ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

/** Security headers for every response. */
const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy() },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
