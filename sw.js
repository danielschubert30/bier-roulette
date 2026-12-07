// Service Worker: macht die App offline-fähig (schlechtes Netz im Stadion).
// Bei jeder Veröffentlichung VERSION hochzählen, damit Handys die neue Fassung laden.
const VERSION = "v1.13.2";
const CACHE = "bier-roulette-" + VERSION;
const NAV_WAIT = 3000;   // so lange wartet der Start aufs Netz, dann kommt die gespeicherte Fassung
const SHELL = [
  "./",
  "index.html",
  "css/style.css",
  "js/app.js",
  "js/wheel.js",
  "js/shootout.js",
  "js/store.js",
  "js/content.js",
  "js/tipp.js",
  "js/sync.js",
  "vendor/firebase/firebase-app.js",
  "vendor/firebase/firebase-auth.js",
  "vendor/firebase/firebase-firestore.js",
  "manifest.webmanifest",
  "assets/fca-logo.png",
  "assets/icon-192.png",
  "assets/icon-512.png",
  "assets/icon-maskable-512.png",
  "assets/apple-touch-icon.png"
];

// GitHub Pages erlaubt dem Browser, jede Datei 10 Minuten zwischenzuspeichern. Deshalb wird hier immer beim Server
// nachgefragt („reload“ bzw. „no-cache“). Sonst landete nach einer Veröffentlichung die alte js/app.js in der neuen Fassung,
// und „Neu laden“ half bis zu 10 Minuten nicht (Durchsicht 07.12.2026).
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("bier-roulette-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Frisch vom Server (am Zwischenspeicher des Browsers vorbei); geht das nicht, ganz normal laden
const fresh = (req) => fetch(req, { cache: "no-cache" }).catch(() => fetch(req));

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Seitenaufruf: erst Netz (für Updates), aber höchstens NAV_WAIT warten, dann die gespeicherte Fassung.
  // Im Stadion ist oft Netz angezeigt, aber es kommt nichts durch: Früher hing der Start dann, bis der Server antwortete.
  // Gespeichert wird nur die App-Seite selbst (keine Fehlerseite, keine andere Datei, die jemand im Browser öffnet).
  if (req.mode === "navigate") {
    const scope = new URL(self.registration.scope).pathname;
    const isApp = url.pathname === scope || url.pathname === scope + "index.html";
    let saved = null;
    const net = fresh(req).then((res) => {
      if (isApp && res.ok && res.type === "basic") {
        const copy = res.clone();
        saved = caches.open(CACHE).then((c) => c.put("index.html", copy));
      }
      return res;
    });
    event.waitUntil(net.then(() => saved).catch(() => {}));   // Speichern auch dann zu Ende führen, wenn die gespeicherte Fassung schon angezeigt wird
    event.respondWith((async () => {
      try {
        const first = await Promise.race([net, new Promise((r) => setTimeout(r, NAV_WAIT, "slow"))]);
        if (first !== "slow") return first;
        return (await caches.match("index.html")) || (await net);
      } catch (e) {
        const hit = await caches.match("index.html");
        if (hit) return hit;
        throw e;
      }
    })());
    return;
  }

  // Schriften von Google: einmal laden, dann aus dem Speicher
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      }))
    );
    return;
  }

  // Eigene Dateien: sofort aus dem Speicher, im Hintergrund beim Server nachfragen
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then((hit) => {
        const net = fresh(req).then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
          return res;
        }).catch(() => hit);
        return hit || net;
      })
    );
  }
});
