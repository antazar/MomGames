// Создано tools/build_app.py — не правьте вручную, запустите его после изменений.
// Хранит все игры на телефоне, чтобы они работали без интернета.
const VERSION = "%VERSION%";
const FILES = [
%FILES%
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
