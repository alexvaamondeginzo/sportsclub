/* MAGMA service worker: shows notifications sent by the club and opens
   the right page when one is tapped. It does not cache anything. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "MAGMA", body: event.data ? event.data.text() : "" };
  }
  // Only paths inside this site («/club/…»), never «//other.site».
  const url = typeof data.url === "string" && /^\/(?![\/\\])/.test(data.url) ? data.url : "/clubs";
  event.waitUntil(
    self.registration.showNotification(data.title || "MAGMA", {
      body: data.body || "",
      tag: data.tag || undefined,
      icon: "/icon.svg",
      badge: "/icon.svg",
      data: { url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = (event.notification.data && event.notification.data.url) || "/clubs";
  const parsed = new URL(path, self.location.origin);
  const target = parsed.origin === self.location.origin ? parsed.href : new URL("/clubs", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if (w.url.startsWith(self.location.origin) && "focus" in w) {
          w.navigate(target);
          return w.focus();
        }
      }
      return self.clients.openWindow(target);
    }),
  );
});
