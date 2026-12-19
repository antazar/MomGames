// Хранит игру на телефоне, чтобы она работала без интернета.
// После любых изменений в файлах увеличьте номер версии — тогда телефон скачает обновление.
const VERSION = "wordsearch-8";
const FILES = [
  "./",
  "index.html",
  "style.css",
  "words.js",
  "../shared/messages.js",
  "../shared/photos.js",
  "../shared/sound.js",
  "../shared/home-button.js",
  "game.js",
  "app.js",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "../shared/bg/01.jpg",
  "../shared/bg/02.jpg",
  "../shared/bg/03.jpg",
  "../shared/bg/04.jpg",
  "../shared/bg/05.jpg",
  "../shared/bg/06.jpg",
  "../shared/bg/07.jpg",
  "../shared/bg/08.jpg",
  "../shared/bg/09.jpg",
  "../shared/bg/10.jpg",
  "../shared/bg/11.jpg",
  "../shared/bg/12.jpg",
  "../shared/bg/13.jpg",
  "../shared/bg/14.jpg",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      // Удаляем только свои старые версии: другие игры на этом сайте хранят свои файлы рядом.
      Promise.all(keys.filter((k) => k.startsWith("wordsearch-") && k !== VERSION).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Сначала сеть (чтобы получать обновления), но не дольше 3 секунд;
// без сети или при слабом сигнале — из памяти телефона.
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const opts = { ignoreSearch: true };
  // Сначала своя копия: у других игр и общего приложения может лежать файл другой версии.
  const fromCache = () => caches.open(VERSION).then((c) => c.match(e.request, opts))
    .then((res) => res || caches.match(e.request, opts));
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
