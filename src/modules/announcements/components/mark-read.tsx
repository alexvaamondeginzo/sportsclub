"use client";

import { useEffect } from "react";
import { markAnnouncementRead } from "../actions";

/** Marks the announcement as read once it has been opened (renders nothing). */
export function MarkRead({ slug, announcementId }: { slug: string; announcementId: string }) {
  useEffect(() => {
    void markAnnouncementRead({ slug, announcementId });
  }, [slug, announcementId]);
  return null;
}
