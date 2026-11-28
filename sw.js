// My Shekinah service worker: makes the site installable and keeps the pass working offline.
const VERSION = "snl-v2";
const CORE = ["./", "./me", "./checkin", "./giftaid", "welcome.css", "style.css", "config.js", "pass.js", "app.js", "logo.png",
  "icons/icon-192.png", "icons/apple-touch-icon.png", "manifest.webmanifest"];
const LIBS = ["https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js",
  "https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => Promise.allSettled([
    ...CORE.map((u) => c.add(new Request(u, { cache: "reload" }))),
    ...LIBS.map((u) => fetch(u, { mode: "no-cors" }).then((r) => c.put(u, r))),
  ])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const CDN = /^https:\/\/(cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
const pageKey = (url) => { const u = new URL(url); u.search = ""; u.hash = ""; if (u.pathname.endsWith(".html")) u.pathname = u.pathname.slice(0, -5); if (u.pathname.endsWith("/index")) u.pathname = u.pathname.slice(0, -5); return u.href; };

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Pages: always try the network first so people get the latest; fall back to the saved copy offline.
  if (req.mode === "navigate" && url.origin === location.origin) {
    e.respondWith((async () => {
      const c = await caches.open(VERSION), key = pageKey(req.url);
      try {
        const res = await fetch(req);
        if (res.ok) c.put(key, res.clone());
        return res;
      } catch {
        return (await c.match(key)) || (await c.match(pageKey(new URL("./me", location).href))) || Response.error();
      }
    })());
    return;
  }

  // Our own files and pinned CDN libraries: serve the saved copy, refresh it in the background.
  if (url.origin === location.origin || CDN.test(req.url)) {
    e.respondWith((async () => {
      const c = await caches.open(VERSION);
      const hit = await c.match(req, { ignoreSearch: url.origin === location.origin });
      const net = fetch(req).then((res) => { if (res.ok || res.type === "opaque") c.put(req, res.clone()); return res; }).catch(() => null);
      if (hit) { e.waitUntil(net); return hit; }
      return (await net) || Response.error();
    })());
  }
  // Everything else (Supabase data, sign-in, photos) goes straight to the network and is never stored.
});
