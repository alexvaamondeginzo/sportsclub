"use client";

import { createContext, useContext } from "react";
import { usePathname } from "next/navigation";
import type { Role } from "@/core/auth/roles";
import type { Sport } from "@/core/sports";
import { tutorialFor } from "@/modules/tutorials/routes";

type Who = { base: string; roles: Role[]; sport: Sport | null };
const TutorialContext = createContext<Who | null>(null);

/** Set once by the club layout: who is looking, so each section can pick its tutorial. */
export function TutorialProvider({ value, children }: { value: Who; children: React.ReactNode }) {
  return <TutorialContext.Provider value={value}>{children}</TutorialContext.Provider>;
}

/** The tutorial of the page being shown, or null when it has none. */
export function useTutorialId(): string | null {
  const who = useContext(TutorialContext);
  const pathname = usePathname();
  if (!who || !pathname) return null;
  // On the club's own domain the address has no /club/<slug> in front.
  const path = pathname.startsWith(`${who.base}/`) ? pathname.slice(who.base.length) : pathname;
  return tutorialFor(path, who.roles, who.sport);
}
