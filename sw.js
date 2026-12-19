// Создано tools/build_app.py — не правьте вручную, запустите его после изменений.
// Хранит все игры на телефоне, чтобы они работали без интернета.
const VERSION = "mom-be256394eb";
const FILES = [
  "./",
  "index.html",
  "home.css",
  "notes.js",
  "home.js",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "wordsearch/",
  "wordsearch/index.html",
  "wordsearch/style.css",
  "wordsearch/words.js",
  "shared/messages.js",
  "shared/photos.js",
  "shared/sound.js",
  "shared/home-button.js",
  "wordsearch/game.js",
  "wordsearch/app.js",
  "wordsearch/manifest.webmanifest",
  "wordsearch/icons/icon-192.png",
  "wordsearch/icons/icon-512.png",
  "wordsearch/icons/icon-maskable-512.png",
  "shared/bg/01.jpg",
  "shared/bg/02.jpg",
  "shared/bg/03.jpg",
  "shared/bg/04.jpg",
  "shared/bg/05.jpg",
  "shared/bg/06.jpg",
  "shared/bg/07.jpg",
  "shared/bg/08.jpg",
  "shared/bg/09.jpg",
  "shared/bg/10.jpg",
  "shared/bg/11.jpg",
  "shared/bg/12.jpg",
  "shared/bg/13.jpg",
  "shared/bg/14.jpg",
  "slova/",
  "slova/index.html",
  "slova/style.css",
  "slova/dict.js",
  "slova/puzzles.js",
  "slova/app.js",
  "slova/manifest.webmanifest",
  "slova/icons/icon-192.png",
  "slova/icons/icon-512.png",
  "slova/icons/icon-maskable-512.png",
  "bolts/",
  "bolts/index.html",
  "bolts/style.css",
  "bolts/game.js",
  "bolts/app.js",
  "bolts/manifest.webmanifest",
  "bolts/icons/icon-192.png",
  "bolts/icons/icon-512.png",
  "bolts/icons/icon-maskable-512.png",
  "gems/",
  "gems/index.html",
  "gems/style.css",
  "gems/picture.js",
  "gems/app.js",
  "gems/manifest.webmanifest",
  "gems/icons/icon-192.png",
  "gems/icons/icon-512.png",
  "gems/icons/icon-maskable-512.png",
  "krug/",
  "krug/index.html",
  "krug/style.css",
  "krug/levels.js",
  "krug/app.js",
  "krug/manifest.webmanifest",
  "krug/icons/icon-192.png",
  "krug/icons/icon-512.png",
  "krug/icons/icon-maskable-512.png",
];
const isPhoto = (url) => url.includes("/bg/");

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await Promise.all(FILES.map(async (f) => {
      // Фотографии не меняются: если они уже есть на телефоне, не качаем их снова.
      const old = isPhoto(f) && await caches.match(f);
      if (old) return cache.put(f, old);
      const res = await fetch(f, { cache: "no-cache" });
      if (!res.ok) throw new Error(`${f}: ${res.status}`);
      await cache.put(f, res);
    }));
  })());
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      // Удаляем только свои старые версии: отдельно установленные игры хранят свои файлы рядом.
      Promise.all(keys.filter((k) => k.startsWith("mom-") && k !== VERSION).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Сначала сеть (чтобы получать обновления), но не дольше 3 секунд;
// без сети или при слабом сигнале — из памяти телефона.
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const key = e.request.url.split(/[?#]/)[0]; // krug/?app и krug/ — одна и та же страница
  const fromCache = () => caches.open(VERSION).then((c) => c.match(key));
  if (isPhoto(key)) {
    e.respondWith(fromCache().then((res) => res || fetch(e.request)));
    return;
  }
  const fromNet = fetch(e.request).then((res) => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(VERSION).then((c) => c.put(key, copy));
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
