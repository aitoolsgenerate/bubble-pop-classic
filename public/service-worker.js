/* eslint-disable no-restricted-globals */
// Bubble Pop Classic - Offline-First Service Worker
// Automatically populated with hashed build assets during `vite build`.

const CACHE_VERSION = 'bubble-pop-classic-v1';
const RUNTIME_FONT_CACHE = 'bubble-pop-fonts-v1';

// Replaced at build time by the Vite plugin with the exact dist/ asset list.
// In dev/source mode this core list still ensures icons, manifest, and shell cache cleanly.
const PRECACHE_ASSETS = /*__PRECACHE_ASSETS__*/ [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  './favicon-32.png',
  './icon.svg',
];

function toAbsoluteUrl(relativePath) {
  return new URL(relativePath, self.registration.scope).href;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_VERSION);
      const uniqueUrls = Array.from(new Set(PRECACHE_ASSETS.map(toAbsoluteUrl)));

      // Cache each resource safely so a single unavailable asset never aborts install.
      await Promise.allSettled(
        uniqueUrls.map(async (url) => {
          try {
            const response = await fetch(url, { cache: 'reload' });
            if (response && response.ok && response.status === 200) {
              await cache.put(url, response.clone());
            }
          } catch {
            // Skip unreachable resource cleanly without failing SW installation
          }
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== CACHE_VERSION && key !== RUNTIME_FONT_CACHE)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Only handle http(s) requests
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // 1. Runtime caching for Google Fonts (CSS & font files)
  if (
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com'
  ) {
    event.respondWith(
      (async () => {
        const fontCache = await caches.open(RUNTIME_FONT_CACHE);
        const cached = await fontCache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response && (response.ok || response.type === 'opaque')) {
            await fontCache.put(request, response.clone());
          }
          return response;
        } catch {
          return cached || Response.error();
        }
      })()
    );
    return;
  }

  // Ignore unrelated third-party requests
  if (url.origin !== self.location.origin) return;

  // Only intercept requests within this app's registered scope
  if (!url.href.startsWith(self.registration.scope)) return;

  // 2. Navigation requests (opening the installed app or refreshing offline)
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_VERSION);
        try {
          const networkResponse = await fetch(request);
          if (networkResponse && networkResponse.ok && networkResponse.status === 200) {
            await cache.put(toAbsoluteUrl('./index.html'), networkResponse.clone());
          }
          return networkResponse;
        } catch {
          const cachedIndex =
            (await cache.match(request, { ignoreSearch: true })) ||
            (await cache.match(toAbsoluteUrl('./index.html'))) ||
            (await cache.match(toAbsoluteUrl('./')));
          if (cachedIndex) return cachedIndex;
          return new Response(
            '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bubble Pop Classic</title></head><body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#061836;color:#fff;font-family:system-ui,sans-serif;text-align:center;padding:24px;"><div><h1 style="margin:0 0 8px">Bubble Pop Classic</h1><p style="opacity:.8">Please reconnect once to finish loading offline files.</p></div></body></html>',
            { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          );
        }
      })()
    );
    return;
  }

  // 3. Same-origin static assets (JS, CSS, images, manifest, icons): Cache-first with background refresh
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_VERSION);
      const cached = await cache.match(request);

      const fetchAndUpdate = fetch(request)
        .then((response) => {
          if (response && response.ok && response.status === 200) {
            cache.put(request, response.clone()).catch(() => {});
          }
          return response;
        })
        .catch(() => null);

      if (cached) {
        // Refresh in background without blocking offline-fast startup
        event.waitUntil(fetchAndUpdate);
        return cached;
      }

      const fresh = await fetchAndUpdate;
      if (fresh) return fresh;
      return Response.error();
    })()
  );
});
