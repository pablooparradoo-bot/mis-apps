/* Mi Habituario: funciona sin conexión y recibe avisos.
   La página se pide primero a la red (para recibir actualizaciones); las librerías y sonidos se guardan la primera vez que se usan. */
const V = "habituario-v2.5.0";
const LIB = "habituario-lib-1";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon-180.png", "./icon-512.png", "./vendor/morphdom.min.js", "./vendor/fonts/inter-latin-wght-normal.woff2", "./ia.js"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => /^habituario-(v\d|lib-)/.test(k) && k !== V && k !== LIB).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);

  if (r.mode === "navigate") {
    e.respondWith(
      fetch(r)
        .then((res) => {
          if (res.ok) { const cp = res.clone(); caches.open(V).then((c) => c.put("./index.html", cp)); }
          return res;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  // Librerías y sonidos: no cambian, primero la copia guardada
  if (u.origin === self.location.origin && /\/(vendor|sounds)\//.test(u.pathname)) {
    e.respondWith(
      caches.open(LIB).then((c) => c.match(r).then((hit) => hit || fetch(r).then((res) => { if (res.ok) c.put(r, res.clone()); return res; })))
    );
    return;
  }

  // Motor de la IA local (transformers.js y onnxruntime) desde jsDelivr: versión fija, se guarda la primera vez
  if (u.host === "cdn.jsdelivr.net" && /\/npm\/(onnxruntime-web|@huggingface\/transformers)@/.test(u.pathname)) {
    e.respondWith(
      caches.open(LIB).then((c) => c.match(r).then((hit) => hit || fetch(r).then((res) => { if (res.ok) c.put(r, res.clone()); return res; })))
    );
    return;
  }

  const fonts = u.host === "fonts.googleapis.com" || u.host === "fonts.gstatic.com";
  if (u.origin === self.location.origin || fonts) {
    e.respondWith(
      caches.match(r).then((hit) => {
        const net = fetch(r)
          .then((res) => {
            if (res.ok || res.type === "opaque") { const cp = res.clone(); caches.open(V).then((c) => c.put(r, cp)); }
            return res;
          })
          .catch(() => hit);
        return hit || net;
      })
    );
  }
});

/* Avisos push */
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: "Mi Habituario", body: e.data ? e.data.text() : "" }; }
  // Formato declarativo (iOS 18.4+ lo muestra sin despertar a este código; aquí queda como respaldo)
  if (d && d.web_push === 8030 && d.notification) { const n = d.notification; d = { title: n.title, body: n.body, tag: n.tag, url: n.navigate || d.url }; }
  e.waitUntil(self.registration.showNotification(d.title || "Mi Habituario", {
    body: d.body || "", tag: d.tag || undefined, icon: "icon-180.png", badge: "icon-180.png", data: { url: d.url || "./" }
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((ws) => {
    for (const w of ws) { if ("focus" in w) { w.navigate(url).catch(() => {}); return w.focus(); } }
    return self.clients.openWindow(url);
  }));
});
