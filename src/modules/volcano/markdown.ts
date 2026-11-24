/**
 * A tiny Markdown reader for Volcano's answers: paragraphs, bullet and
 * numbered lists, headings as bold lines, **bold**, *italic*, `code`,
 * [links](…) and bare URLs. It produces plain data that React renders as
 * text, so model output can never inject HTML. Links only to our own
 * pages (/…) or https sites. Pure and unit-tested.
 */

export type Inline =
  | { t: "text"; v: string }
  | { t: "strong"; c: Inline[] }
  | { t: "em"; c: Inline[] }
  | { t: "code"; v: string }
  | { t: "link"; href: string; external: boolean; c: Inline[] };

export type Block = { t: "p"; c: Inline[] } | { t: "h"; c: Inline[] } | { t: "ul"; items: Inline[][] } | { t: "ol"; start: number; items: Inline[][] };

/** Safe destination, or null: same-site paths and https links only. */
export function safeHref(raw: string): { href: string; external: boolean } | null {
  const href = raw.trim();
  if (/^\/(?!\/)[^\s]*$/.test(href)) return { href, external: false };
  try {
    const u = new URL(href);
    if (u.protocol === "https:") return { href: u.toString(), external: true };
  } catch {
    // not a URL
  }
  return null;
}

const URL_RE = /https:\/\/[^\s<>()]+[^\s<>().,;:!?¿¡"'»]/;

export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  let rest = src;
  const pushText = (v: string) => {
    if (!v) return;
    const last = out.at(-1);
    if (last?.t === "text") last.v += v;
    else out.push({ t: "text", v });
  };
  while (rest.length) {
    const candidates: { i: number; kind: string; m: RegExpExecArray }[] = [];
    const tryRe = (kind: string, re: RegExp) => {
      const m = re.exec(rest);
      if (m) candidates.push({ i: m.index, kind, m });
    };
    tryRe("link", /\[([^\]\n]{1,300})\]\(([^)\s]{1,2000})\)/);
    tryRe("strong", /\*\*([^*\n](?:[^*\n]|\*(?!\*))*?)\*\*/);
    tryRe("em", /(?<![*\w])\*([^*\n]+?)\*(?![*\w])/);
    tryRe("code", /`([^`\n]{1,200})`/);
    tryRe("url", URL_RE);
    if (candidates.length === 0) {
      pushText(rest);
      break;
    }
    candidates.sort((a, b) => a.i - b.i || (a.kind === "link" ? -1 : 1));
    const { i, kind, m } = candidates[0];
    pushText(rest.slice(0, i));
    if (kind === "link") {
      const safe = safeHref(m[2]);
      if (safe) out.push({ t: "link", ...safe, c: parseInline(m[1]) });
      else pushText(m[1]);
    } else if (kind === "strong") out.push({ t: "strong", c: parseInline(m[1]) });
    else if (kind === "em") out.push({ t: "em", c: parseInline(m[1]) });
    else if (kind === "code") out.push({ t: "code", v: m[1] });
    else {
      const safe = safeHref(m[0]);
      if (safe) out.push({ t: "link", ...safe, c: [{ t: "text", v: prettyUrl(m[0]) }] });
      else pushText(m[0]);
    }
    rest = rest.slice(i + m[0].length);
  }
  return out;
}

/** «https://www.google.com/maps/dir/?api=1…» → «google.com/maps/…» for bare links. */
function prettyUrl(url: string): string {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    const path = u.pathname.length > 1 ? `${u.pathname.split("/").slice(0, 2).join("/")}${u.pathname.split("/").length > 2 ? "/…" : ""}` : "";
    return `${host}${path}`;
  } catch {
    return url;
  }
}

export function parseMarkdown(src: string): Block[] {
  const lines = src.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ t: "p", c: parseInline(para.join(" ").trim()) });
    para = [];
  };
  for (const raw of lines) {
    const line = raw.trimEnd();
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    const numbered = /^\s*(\d{1,3})[.)]\s+(.*)$/.exec(line);
    const heading = /^\s*#{1,6}\s+(.*)$/.exec(line);
    if (!line.trim() || /^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      flush();
      continue;
    }
    if (heading) {
      flush();
      blocks.push({ t: "h", c: parseInline(heading[1].replace(/\*\*/g, "")) });
    } else if (bullet) {
      flush();
      const last = blocks.at(-1);
      if (last?.t === "ul") last.items.push(parseInline(bullet[1]));
      else blocks.push({ t: "ul", items: [parseInline(bullet[1])] });
    } else if (numbered) {
      flush();
      const last = blocks.at(-1);
      if (last?.t === "ol") last.items.push(parseInline(numbered[2]));
      else blocks.push({ t: "ol", start: Number(numbered[1]), items: [parseInline(numbered[2])] });
    } else if (/^\s{2,}\S/.test(raw) && (blocks.at(-1)?.t === "ul" || blocks.at(-1)?.t === "ol") && para.length === 0) {
      // Continuation of the previous list item.
      const last = blocks.at(-1) as Extract<Block, { t: "ul" | "ol" }>;
      last.items[last.items.length - 1].push({ t: "text", v: " " }, ...parseInline(line.trim()));
    } else {
      para.push(line.trim());
    }
  }
  flush();
  return blocks;
}
