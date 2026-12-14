// Хранит игру на телефоне, чтобы она работала без интернета.
// После любых изменений в файлах увеличьте номер версии — тогда телефон скачает обновление.
const VERSION = "wordsearch-4";
const FILES = [
  "./",
  "index.html",
  "style.css",
  "words.js",
  "messages.js",
  "photos.js",
  "game.js",
  "app.js",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "bg/01.jpg",
  "bg/02.jpg",
  "bg/03.jpg",
  "bg/04.jpg",
  "bg/05.jpg",
  "bg/06.jpg",
  "bg/07.jpg",
  "bg/08.jpg",
  "bg/09.jpg",
  "bg/10.jpg",
  "bg/11.jpg",
  "bg/12.jpg",
  "bg/13.jpg",
  "bg/14.jpg",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Сначала сеть (чтобы получать обновления), но не дольше 3 секунд;
// без сети или при слабом сигнале — из памяти телефона.
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const fromCache = () => caches.match(e.request, { ignoreSearch: true });
  // Фотографии не меняются: берём их из памяти телефона, чтобы не тратить интернет.
  if (new URL(e.request.url).pathname.includes("/bg/")) {
    e.respondWith(fromCache().then((res) => res || fetch(e.request)));
    return;
  }
  const fromNet = fetch(e.request).then((res) => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(VERSION).then((c) => c.put(e.request, copy));
    }
    return res;
  });
  const timeout = new Promise((resolve) => setTimeout(resolve, 3000));
  e.respondWith(
    Promise.race([fromNet, timeout.then(fromCache)])
      .then((res) => res || fromNet)
      .catch(() => fromCache().then((res) => res || Response.error()))
  );
});
