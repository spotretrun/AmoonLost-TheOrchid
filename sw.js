
const CACHE = "amoon-orchid-v2";

const CORE_FILES = [
  "./",
  "./index.html",
  "./game.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

const OPTIONAL_FILES = [
  "./assets/backgrounds/level1_school_morning_map.png"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);

    await cache.addAll(CORE_FILES);

    // Background bersifat opsional agar instalasi
    // tetap berhasil jika gambarnya belum tersedia.
    for (const file of OPTIONAL_FILES) {
      try {
        const response = await fetch(file);

        if (response.ok) {
          await cache.put(file, response);
        }
      } catch (error) {
        console.log("Background belum tersedia:", file);
      }
    }

    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();

    await Promise.all(
      keys
        .filter(key => key !== CACHE)
        .map(key => caches.delete(key))
    );

    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;

  event.respondWith((async () => {
    const cached = await caches.match(event.request);

    if (cached) return cached;

    try {
      const response = await fetch(event.request);

      if (response.ok) {
        const cache = await caches.open(CACHE);
        cache.put(event.request, response.clone());
      }

      return response;
    } catch (error) {
      if (event.request.mode === "navigate") {
        return caches.match("./index.html");
      }

      return new Response("File tidak tersedia", {
        status: 503
      });
    }
  })());
});
