const CACHE = "amoon-orchid-v16";

const CORE_FILES = [
  "./",
  "./index.html",
  "./game.js",
  "./v13.js",
  "./menu.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./assets/backgrounds/background.png",
  "./assets/props/tokoaa.png",
  "./assets/props/tokonail.png",
  "./assets/props/tokgalon.png"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);

    await Promise.all(CORE_FILES.map(async file => {
      try {
        const response = await fetch(file, {cache:"no-store"});

        if (response.ok) {
          await cache.put(file, response);
        }
      } catch (error) {
        console.warn("Cache file dilewati:", file, error);
      }
    }));

    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();

    await Promise.all(
      keys
        .filter(key =>
          key.startsWith("amoon-orchid-") && key !== CACHE
        )
        .map(key => caches.delete(key))
    );

    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);

  if (url.origin !== self.location.origin) return;

  if (
    url.pathname.endsWith("/game.js") ||
    url.pathname.endsWith("/index.html") ||
    url.pathname.endsWith("/sw.js") ||
    url.pathname.endsWith("/v13.js") ||
    url.pathname.endsWith("/menu.js")
  ) {
    event.respondWith((async () => {
      try {
        const response = await fetch(event.request, {
          cache:"no-store"
        });

        if (response.ok) {
          const cache = await caches.open(CACHE);
          await cache.put(event.request, response.clone());
        }

        return response;
      } catch (error) {
        return await caches.match(event.request) ||
          new Response("File tidak tersedia", {status:503});
      }
    })());

    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(event.request);

    if (cached) return cached;

    try {
      return await fetch(event.request);
    } catch (error) {
      return new Response("File tidak tersedia", {status:503});
    }
  })());
});