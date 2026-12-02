/* MUPGLOBAL SARL – Pompage solaire : disponible hors connexion, mise à jour automatique quand Internet est disponible */
const CACHE = "mupglobal-pompe-202612022020";
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-maskable-192.png", "./icon-maskable-512.png", "./apple-touch-icon.png", "./installer.html", "./qr-installer.png"];
/* cache: "reload" : la nouvelle version est téléchargée du serveur, jamais reprise du cache du navigateur */
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("mupglobal-pompe-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (/[?&]maj=/.test(u.search)) return; /* vérification de version par la page : toujours sur le réseau, jamais mise en cache */
  if (e.request.mode === "navigate") {
    /* démarrage immédiat : la version enregistrée s'ouvre tout de suite, la nouvelle se télécharge en arrière-plan
       et s'applique au démarrage suivant (ou tout de suite si l'utilisateur touche « Mettre à jour ») */
    const key = /installer\.html$/.test(u.pathname) ? "./installer.html" : "./index.html";
    const net = caches.open(CACHE).then((c) => c.match(key).then((old) => fetch(e.request, { cache: "no-cache" }).then((r) => {
      if (!r.ok) return r;
      const tag = (x) => x && (x.headers.get("etag") || x.headers.get("last-modified") || "");
      const changed = old && tag(old) && tag(r) && tag(old) !== tag(r);
      return c.put(key, r.clone()).then(() => {
        if (changed) self.clients.matchAll({ type: "window" }).then((cs) => cs.forEach((w) => w.postMessage({ type: "mupglobal-maj" })));
        return r;
      });
    })));
    e.respondWith(caches.match(key).then((m) => {
      if (m) { e.waitUntil(net.catch(() => {})); return m; }
      return net.catch(() => caches.match(key));
    }));
    return;
  }
  e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request).then((r) => { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); return r; })));
});
