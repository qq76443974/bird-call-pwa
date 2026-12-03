"use strict";

// 离线缓存：首次打开时把页面、图标和全部音频缓存下来，之后断网也能用
const CACHE = "birdcall-v2";

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const list = await (await fetch("cache-list.json")).json();
      const cache = await caches.open(CACHE);
      await cache.addAll(list);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    (async () => {
      const cached = await caches.match(event.request, { ignoreSearch: true });
      if (cached) return cached;
      try {
        return await fetch(event.request);
      } catch (e) {
        return cached || Response.error();
      }
    })()
  );
});
