"use client";

import { useEffect } from "react";

/**
 * Asks the service worker to keep these pages on the phone (today's
 * sessions, today's matches), so they open later without signal. Does
 * nothing without a service worker or without connection.
 */
export function KeepForOffline({ urls }: { urls: string[] }) {
  const key = urls.join("|");
  useEffect(() => {
    if (!key || !("serviceWorker" in navigator) || !navigator.onLine) return;
    const list = key.split("|");
    // After the page has settled, not competing with it for the network.
    const id = window.setTimeout(() => {
      navigator.serviceWorker.ready.then((reg) => reg.active?.postMessage({ type: "keep-pages", urls: list })).catch(() => undefined);
    }, 3000);
    return () => window.clearTimeout(id);
  }, [key]);
  return null;
}
