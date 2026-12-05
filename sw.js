// Офлайн-режим: все файлы приложения хранятся на устройстве.
const V = "koshelek-v3";
const FILES = ["./", "index.html", "config.js", "manifest.webmanifest", "icon-192.png", "icon-512.png",
  "vendor/firebase-app-compat.js", "vendor/firebase-auth-compat.js", "vendor/firebase-firestore-compat.js"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  // Шрифты Google: кэшируем при первом открытии
  if (u.host === "fonts.googleapis.com" || u.host === "fonts.gstatic.com") {
    e.respondWith(caches.open(V).then(c => c.match(e.request).then(r => r || fetch(e.request).then(n => { c.put(e.request, n.clone()); return n; }))));
    return;
  }
  if (u.origin !== location.origin) return; // запросы Firebase идут напрямую
  // Сразу из кэша (мгновенно и без сети), а в фоне подтягиваем обновление
  e.respondWith(caches.open(V).then(c => c.match(e.request, {ignoreSearch: true}).then(r => {
    const net = fetch(e.request).then(n => { if (n.ok) c.put(e.request, n.clone()); return n; });
    if (r) { e.waitUntil(net.catch(() => {})); return r; }
    return net.catch(() => c.match("index.html"));
  })));
});
