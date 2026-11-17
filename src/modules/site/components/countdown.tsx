"use client";

import { useEffect, useState } from "react";
import { splitSpan } from "../time";

/**
 * Days, hours and minutes until a moment. Rendered on the server with the
 * values at request time, then kept up to date each minute in the browser.
 */
export function Countdown({ to, labels, initial }: { to: string; labels: [string, string, string]; initial: [number, number, number] }) {
  const [parts, setParts] = useState(initial);
  useEffect(() => {
    const tick = () => setParts(splitSpan(new Date(to).getTime() - Date.now()));
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, [to]);
  return (
    <div className="grid grid-cols-3 gap-3" role="timer" aria-label={`${parts[0]} ${labels[0]}, ${parts[1]} ${labels[1]}, ${parts[2]} ${labels[2]}`}>
      {parts.map((v, i) => (
        <div key={labels[i]} className="site-glass rounded-[18px] px-2 py-5 text-center" aria-hidden>
          <div className="display text-[3.4rem] leading-none">{i === 0 ? v : String(v).padStart(2, "0")}</div>
          <div className="mt-2 text-xs tracking-[0.14em] text-white/80 uppercase">{labels[i]}</div>
        </div>
      ))}
    </div>
  );
}
