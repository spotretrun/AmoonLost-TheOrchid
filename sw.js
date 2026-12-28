
const CACHE = "amoon-orchid-v3";

const CORE_FILES = [
  "./",
  "./index.html",
  "./game.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE_FILES);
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

  const url = new URL(event.request.url);

  // Selalu cek versi terbaru game.js dari server
  if (url.pathname.endsWith("/game.js")) {
    event.respondWith((async () => {
      try {
        const response = await fetch(event.request, {
          cache: "no-store"
        });

        if (response.ok) {
          const cache = await caches.open(CACHE);
          await cache.put(event.request, response.clone());
        }

        return response;
      } catch (error) {
        const cached = await caches.match(event.request);

        return cached || new Response(
          "game.js tidak tersedia",
          { status: 503 }
        );
      }
    })());

    return;
  }

  // File lainnya menggunakan cache terlebih dahulu
  event.respondWith((async () => {
    const cached = await caches.match(event.request);

    if (cached) return cached;

    try {
      const response = await fetch(event.request);

      if (response.ok) {
        const cache = await caches.open(CACHE);
        await cache.put(event.request, response.clone());
      }

      return response;
    } catch (error) {
      if (event.request.mode === "navigate") {
        return await caches.match("./index.html");
      }

      return new Response("File tidak tersedia", {
        status: 503
      });
    }
  })());
});
