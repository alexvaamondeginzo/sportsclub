/* MAGMA service worker.
   1. Notifications sent by the club; tapping one opens the right page.
   2. Use without signal: the pages for taking attendance and following a
      match live are kept on the phone (the last version seen, or prepared
      in advance by the app), with the files they need, so they open in a
      sports hall without coverage. Changes made there wait in the app's
      queue (localStorage) and are sent when the connection comes back.
   Kept pages are deleted when the person signs out (the login page). */
const VERSION = "v2";
const STATIC = `magma-static-${VERSION}`;
const PAGES = `magma-pages-${VERSION}`;
const OFFLINE_URL = "/offline.html";
// Pages that make sense without signal: training sessions and the live match page.
const KEEP = /^\/club\/[a-z0-9-]+\/(entrenamientos(\/[0-9a-f-]{36})?|competicion\/partido\/[0-9a-f-]{36}\/directo)\/?$/;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC)
      .then((c) => c.addAll([OFFLINE_URL, "/icon.svg"]))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("magma-") && k !== STATIC && k !== PAGES).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const isStatic = (url) => url.origin === self.location.origin && url.pathname.startsWith("/_next/static/");
const keepable = (url) => url.origin === self.location.origin && KEEP.test(url.pathname) && !url.search;

// The scripts and styles a page needs (content-hashed, never change): kept with the page.
async function keepAssets(html) {
  const found = new Set();
  for (const m of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"?]+\.(?:js|css|woff2)(?:\?[^"]*)?)"/g)) found.add(m[1].replace(/&amp;/g, "&"));
  if (found.size === 0) return;
  const cache = await caches.open(STATIC);
  await Promise.all(
    [...found].map(async (path) => {
      if (await cache.match(path)) return;
      try {
        const res = await fetch(path);
        if (res.ok) await cache.put(path, res);
      } catch {
        /* offline: next time */
      }
    }),
  );
}

async function keepPage(url, res) {
  // Only real pages of the signed-in person: not redirects (to the login), not errors.
  if (!res || !res.ok || res.status !== 200 || res.type !== "basic" || res.redirected) return;
  if (!(res.headers.get("content-type") || "").includes("text/html")) return;
  const html = await res.clone().text();
  const cache = await caches.open(PAGES);
  await cache.put(url, res);
  await keepAssets(html);
}

async function navigate(event) {
  const url = new URL(event.request.url);
  if (url.pathname === "/login" || url.pathname.startsWith("/login/")) {
    // Signing out (or in as someone else): nobody else's pages stay on this phone.
    event.waitUntil(caches.delete(PAGES));
  }
  try {
    const res = await fetch(event.request);
    if (keepable(url)) event.waitUntil(keepPage(url.href, res.clone()));
    return res;
  } catch {
    const kept = keepable(url) ? await caches.match(url.href, { cacheName: PAGES }) : undefined;
    return kept || (await caches.match(OFFLINE_URL, { cacheName: STATIC })) || Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    event.respondWith(navigate(event));
    return;
  }
  if (isStatic(url)) {
    event.respondWith(
      caches.open(STATIC).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      }),
    );
  }
});

// The app asks to prepare pages in advance (today's sessions, today's matches).
self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (event.origin && event.origin !== self.location.origin) return;
  if (data.type === "keep-pages" && Array.isArray(data.urls)) {
    const urls = data.urls
      .slice(0, 20)
      .map((u) => {
        try {
          return new URL(u, self.location.origin);
        } catch {
          return null;
        }
      })
      .filter((u) => u && keepable(u));
    event.waitUntil(
      Promise.all(
        urls.map(async (u) => {
          try {
            const res = await fetch(u.href, { credentials: "same-origin", redirect: "follow" });
            await keepPage(u.href, res);
          } catch {
            /* offline */
          }
        }),
      ),
    );
  }
  if (data.type === "forget-pages") event.waitUntil(caches.delete(PAGES));
});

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
