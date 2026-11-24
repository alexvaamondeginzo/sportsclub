import Link from "next/link";
import { Fragment } from "react";
import { parseMarkdown, type Inline } from "../markdown";

/** Renders an answer. Everything is React text: no HTML from the model ever reaches the page. */
export function VolcanoMarkdown({ text, onNavigate }: { text: string; onNavigate?: () => void }) {
  const blocks = parseMarkdown(text);
  return (
    <div className="grid gap-2.5 leading-relaxed [overflow-wrap:anywhere]">
      {blocks.map((b, i) => {
        if (b.t === "p") return <p key={i}>{inline(b.c, onNavigate)}</p>;
        if (b.t === "h") return <p key={i} className="font-semibold">{inline(b.c, onNavigate)}</p>;
        if (b.t === "ul") {
          return (
            <ul key={i} className="grid list-disc gap-1 pl-5 marker:text-[#ff6a1a]">
              {b.items.map((it, j) => (
                <li key={j}>{inline(it, onNavigate)}</li>
              ))}
            </ul>
          );
        }
        return (
          <ol key={i} start={b.start} className="grid list-decimal gap-1 pl-5 marker:text-muted-foreground">
            {b.items.map((it, j) => (
              <li key={j}>{inline(it, onNavigate)}</li>
            ))}
          </ol>
        );
      })}
    </div>
  );
}

function inline(nodes: Inline[], onNavigate?: () => void): React.ReactNode {
  return nodes.map((n, i) => {
    switch (n.t) {
      case "text":
        return <Fragment key={i}>{n.v}</Fragment>;
      case "strong":
        return <strong key={i} className="font-semibold text-foreground">{inline(n.c, onNavigate)}</strong>;
      case "em":
        return <em key={i}>{inline(n.c, onNavigate)}</em>;
      case "code":
        return (
          <code key={i} className="rounded bg-white/10 px-1 py-0.5 text-[0.9em]">
            {n.v}
          </code>
        );
      case "link":
        return n.external ? (
          <a key={i} href={n.href} target="_blank" rel="noopener noreferrer" className="font-medium text-[#ff8a4a] underline underline-offset-2 hover:text-[#ffa36e]">
            {inline(n.c, onNavigate)}
          </a>
        ) : (
          <Link key={i} href={n.href} onClick={onNavigate} className="font-medium text-[#ff8a4a] underline underline-offset-2 hover:text-[#ffa36e]">
            {inline(n.c, onNavigate)}
          </Link>
        );
    }
  });
}
