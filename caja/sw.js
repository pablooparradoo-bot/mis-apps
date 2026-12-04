/* Caja de Pablo: funciona sin conexión y recibe avisos.
   La página se pide primero a la red (para recibir actualizaciones) y, si no hay red, se usa la copia guardada.
   Las librerías (vendor/) se guardan la primera vez que se usan. */
const V = "caja-v3.0.0";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon-180.png", "./icon-512.png", "./vendor/dexie.min.js", "./vendor/morphdom.min.js"];
const LIGHT = ["./vendor/fuse.min.js", "./vendor/chrono.min.js", "./vendor/echarts.min.js", "./vendor/sortable.min.js", "./vendor/confetti.js"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(V)
      .then((c) => c.addAll(SHELL).then(() => c.addAll(LIGHT).catch(() => {})))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith("caja-") && k !== V).map((k) => caches.delete(k))))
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
        .catch(() => caches.match("./index.html", { ignoreSearch: true }))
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

/* Avisos: los manda el robot de tu repositorio privado (caja/enviar.mjs). */
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: "Caja", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(
    self.registration.showNotification(d.title || "Caja", {
      body: d.body || "",
      tag: d.tag || undefined,
      icon: "./icon-180.png",
      badge: "./icon-180.png",
      data: { url: d.url || "./" },
    })
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
      for (const c of cs) {
        if (c.url.startsWith(self.registration.scope) && "focus" in c) {
          if ("navigate" in c) c.navigate(url).catch(() => {});
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
