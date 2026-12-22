// Офлайн-режим: все файлы приложения хранятся на устройстве.
// Push-напоминания: Firebase Cloud Messaging показывает уведомление, даже когда приложение закрыто.
try {
  importScripts("config.js", "vendor/firebase-app-compat.js", "vendor/firebase-messaging-compat.js");
  if (self.FB_CONFIG) { firebase.initializeApp(self.FB_CONFIG); firebase.messaging(); }
} catch (e) {}
const V = "koshelek-v17";
const FILES = ["./", "index.html", "i18n.js", "config.js", "manifest.webmanifest", "icon-192.png", "icon-512.png",
  "vendor/firebase-app-compat.js", "vendor/firebase-auth-compat.js", "vendor/firebase-firestore-compat.js", "vendor/firebase-messaging-compat.js"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, {cache: "reload"})))).then(() => self.skipWaiting())); });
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
  // Сама страница: сначала из сети (чтобы новая версия была видна сразу), без сети или при долгом ответе — из кэша
  if (e.request.mode === "navigate") {
    e.respondWith(caches.open(V).then(c => {
      const net = fetch(e.request, {cache: "no-store"}).then(n => { if (n.ok) c.put("index.html", n.clone()); return n; });
      const cached = () => c.match(e.request, {ignoreSearch: true}).then(r => r || c.match("index.html"));
      const slow = new Promise(res => setTimeout(res, 3500)).then(cached);
      return Promise.race([net.catch(cached), slow.then(r => r || net)]).then(r => r || net);
    }));
    return;
  }
  // Остальные файлы: сразу из кэша (мгновенно и без сети), а в фоне подтягиваем обновление
  e.respondWith(caches.open(V).then(c => c.match(e.request, {ignoreSearch: true}).then(r => {
    const net = fetch(e.request).then(n => { if (n.ok) c.put(e.request, n.clone()); return n; });
    if (r) { e.waitUntil(net.catch(() => {})); return r; }
    return net.catch(() => c.match("index.html"));
  })));
});

// Нажатие на уведомление открывает приложение
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type: "window", includeUncontrolled: true}).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow("./#reminders")));
});
