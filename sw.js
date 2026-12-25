/* MUPGLOBAL SARL – Pompage solaire : disponible hors connexion, mise à jour automatique quand Internet est disponible */
const CACHE = "mupglobal-pompe-202612252315";
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.4efe6ec3.png", "./icon-512.85e7868c.png", "./icon-maskable-192.df87dc8d.png", "./icon-maskable-512.bd67de75.png", "./apple-touch-icon.85e2905b.png", "./installer.html", "./qr-installer.png"];
/* cache: "reload" : la nouvelle version est téléchargée du serveur, jamais reprise du cache du navigateur */
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("mupglobal-pompe-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
/* page affichée seulement si l'application n'est pas encore enregistrée sur le téléphone et qu'Internet ne répond pas */
const offline = () => new Response(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mup Solar Pumping</title><body style="margin:0;font:16px/1.5 system-ui,sans-serif;background:#f4f7f5;color:#14231a;display:grid;place-items:center;min-height:100vh;text-align:center;padding:24px;box-sizing:border-box"><div><h1 style="color:#0B5A2E;font-size:22px">Mup Solar Pumping</h1><p>Connexion Internet trop faible pour ouvrir l'application la première fois ou terminer la mise à jour.</p><p>Vos projets sont conservés sur le téléphone.</p><button onclick="location.reload()" style="font:600 16px system-ui;background:#0B5A2E;color:#fff;border:0;border-radius:12px;padding:12px 22px">Réessayer</button></div><script>addEventListener("online",()=>location.reload())</script></body></html>`, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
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
    /* jamais d'écran « Ce site est inaccessible » : copie enregistrée (même partielle), sinon nouvel essai réseau, sinon page d'attente */
    const saved = () => caches.match(key).then((m) => m || caches.match("./") || caches.match(key, { ignoreSearch: true, ignoreVary: true }));
    const retry = () => new Promise((ok) => setTimeout(ok, 1500)).then(() => fetch(u.origin + u.pathname, { cache: "reload" }));
    e.respondWith(saved().then((m) => {
      if (m) { e.waitUntil(net.catch(() => {})); return m; }
      return net.then((r) => r && r.type !== "opaqueredirect" ? r : Promise.reject()).catch(() => saved().then((m2) => m2 || retry())).catch(() => saved().then((m3) => m3 || offline()));
    }));
    return;
  }
  e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request).then((r) => { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); return r; })));
});
