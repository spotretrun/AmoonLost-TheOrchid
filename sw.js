const CACHE = "amoon-orchid-v6";

const CORE_FILES = [
  "./",
  "./index.html",
  "./game.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./assets/character/crouch/crouch_right.png",
  "./assets/character/crouch/crouch_left.png",
  "./assets/character/jump/right/jump_01.png",
  "./assets/character/jump/right/jump_02.png",
  "./assets/character/jump/right/jump_03.png",
  "./assets/character/jump/right/jump_04.png",
  "./assets/character/jump/right/jump_05.png",
  "./assets/character/jump/right/jump_06.png",
  "./assets/character/jump/left/jump_01.png",
  "./assets/character/jump/left/jump_02.png",
  "./assets/character/jump/left/jump_03.png",
  "./assets/character/jump/left/jump_04.png",
  "./assets/character/jump/left/jump_05.png",
  "./assets/character/jump/left/jump_06.png"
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
      keys.filter(key => key !== CACHE).map(key => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);

  if (url.pathname.endsWith("/game.js") || url.pathname.endsWith("/index.html")) {
    event.respondWith((async () => {
      try {
        const response = await fetch(event.request, { cache: "no-store" });
        if (response.ok) {
          const cache = await caches.open(CACHE);
          await cache.put(event.request, response.clone());
        }
        return response;
      } catch (error) {
        return await caches.match(event.request) ||
          new Response("File tidak tersedia", { status: 503 });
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
      return new Response("File tidak tersedia", { status: 503 });
    }
  })());
});