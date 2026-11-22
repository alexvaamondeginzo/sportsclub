"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The right side of the home: quiet at first, just one question. When the
 * visitor scrolls on this side (or follows the link from the left on a
 * phone), the rest fades in. The two sides share the same background and
 * neither shows a scrollbar, so the page reads as one.
 */
export function VipSide({ children }: { children: React.ReactNode }) {
  const [shown, setShown] = useState(false);
  return (
    <section
      id="vip"
      aria-labelledby="vip-title"
      onScroll={(e) => {
        if (!shown && e.currentTarget.scrollTop > 24) setShown(true);
      }}
      className="no-scrollbar relative lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain"
    >
      <div className="flex flex-col justify-end px-6 pt-4 pb-16 md:px-12 lg:min-h-dvh lg:justify-center lg:pb-8">
        <p className="max-w-sm text-xl text-muted-foreground">¿Y si tu club tuviera su propia web?</p>
        <a
          href="#vip-more"
          onClick={() => setShown(true)}
          className="mt-3 inline-flex w-fit items-center gap-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Baja por aquí y te lo contamos
          <ChevronDown className="size-4" aria-hidden />
        </a>
      </div>
      {/* On phones it is always visible: there is no «side» to scroll there. */}
      <div
        id="vip-more"
        className={cn("scroll-mt-8 px-6 pb-20 transition-opacity duration-700 md:px-12 motion-reduce:transition-none", shown ? "opacity-100" : "max-lg:opacity-100 lg:opacity-0")}
        onFocusCapture={() => setShown(true)}
      >
        {children}
      </div>
    </section>
  );
}
