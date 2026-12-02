// subir el número en cada despliegue
const CACHE_NAME = "cima-v4";
const DATA_CACHE_NAME = "cima-data-v1";
const OSM_TILE_CACHE_NAME = "cima-osm-tiles-v1";
const MAX_OSM_TILES = 500;
const OFFLINE_FALLBACK = "/offline.html";

const PAGE_ROUTES = [
  "/",
  "/mapa",
  "/archivos",
  "/login",
  "/register",
  "/admin",
  "/glosario",
  "/notas",
  "/acerca",
];

const SHELL_ASSETS = [
  OFFLINE_FALLBACK,
  "/manifest.webmanifest",
  "/maplibre-gl-worker.js",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-192-maskable.png",
  "/icons/icon-512-maskable.png",
];

const STATIC_ASSET_REGEX = /(\/_next\/static\/[^"'\s<>\\]+)/g;

function isCacheFirstAsset(pathname) {
  return (
    pathname.startsWith("/_next/static/") ||
    pathname === "/maplibre-gl-worker.js" ||
    pathname.endsWith(".geojson") ||
    pathname.startsWith("/icons/") ||
    pathname === "/manifest.webmanifest" ||
    pathname === OFFLINE_FALLBACK
  );
}

async function precacheAppShell() {
  const cache = await caches.open(CACHE_NAME);

  await Promise.allSettled(
    SHELL_ASSETS.map(async (assetUrl) => {
      const response = await fetch(assetUrl, { cache: "no-cache" });
      if (response.ok) {
        await cache.put(assetUrl, response.clone());
      }
    }),
  );

  const discoveredAssets = new Set();

  await Promise.allSettled(
    PAGE_ROUTES.map(async (routeUrl) => {
      const response = await fetch(routeUrl, { cache: "no-cache" });
      if (!response.ok) {
        return;
      }
      await cache.put(routeUrl, response.clone());
      const html = await response.text();
      let match = STATIC_ASSET_REGEX.exec(html);
      while (match !== null) {
        discoveredAssets.add(match[1]);
        match = STATIC_ASSET_REGEX.exec(html);
      }
      STATIC_ASSET_REGEX.lastIndex = 0;
    }),
  );

  await Promise.allSettled(
    Array.from(discoveredAssets).map(async (chunkUrl) => {
      const existing = await cache.match(chunkUrl);
      if (existing) {
        return;
      }
      const response = await fetch(chunkUrl);
      if (response.ok) {
        await cache.put(chunkUrl, response.clone());
      }
    }),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(precacheAppShell().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  const allowedCaches = new Set([CACHE_NAME, DATA_CACHE_NAME, OSM_TILE_CACHE_NAME]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !allowedCaches.has(key))
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function cacheFirst(request, cacheName = CACHE_NAME) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) {
    return cached;
  }

  const networkResponse = await fetch(request);
  if (networkResponse.ok) {
    await cache.put(request, networkResponse.clone());
  }
  return networkResponse;
}

async function staleWhileRevalidatePage(request, pathname, event) {
  const cache = await caches.open(CACHE_NAME);
  const cached = (await cache.match(pathname)) || (await cache.match(request));

  const networkPromise = fetch(request)
    .then(async (response) => {
      if (response.ok) {
        await cache.put(pathname, response.clone());
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    event.waitUntil(networkPromise);
    return cached;
  }

  const networkResponse = await networkPromise;
  if (networkResponse) {
    return networkResponse;
  }

  const fallback = await cache.match(OFFLINE_FALLBACK);
  if (fallback) {
    return fallback;
  }

  return new Response("Sin conexión", {
    status: 503,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

async function cacheOsmTile(request) {
  const cache = await caches.open(OSM_TILE_CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) {
    return cached;
  }

  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok || networkResponse.type === "opaque") {
      await cache.put(request, networkResponse.clone());
      const keys = await cache.keys();
      if (keys.length > MAX_OSM_TILES) {
        const excess = keys.length - MAX_OSM_TILES;
        await Promise.all(keys.slice(0, excess).map((key) => cache.delete(key)));
      }
    }
    return networkResponse;
  } catch {
    return new Response("", { status: 504, statusText: "Tile offline" });
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  // Cacheo en tiempo de ejecución (runtime) de teselas OSM visitadas, tope 500
  if (url.hostname === "tile.openstreetmap.org" && url.pathname.endsWith(".png")) {
    event.respondWith(cacheOsmTile(request));
    return;
  }

  if (url.origin !== self.location.origin) {
    return;
  }

  // Nunca cachear /api/* ni capas restringidas
  if (url.pathname.startsWith("/api/") || url.pathname.includes("restringido")) {
    return;
  }

  // Cache-first para GeoJSON en cima-data-v1
  if (url.pathname.endsWith(".geojson")) {
    event.respondWith(cacheFirst(request, DATA_CACHE_NAME));
    return;
  }

  // Cache-first for /_next/static/*, maplibre worker, icons, manifest
  if (isCacheFirstAsset(url.pathname)) {
    event.respondWith(cacheFirst(request, CACHE_NAME));
    return;
  }

  // Stale-while-revalidate for page navigations with offline fallback
  if (request.mode === "navigate") {
    event.respondWith(staleWhileRevalidatePage(request, url.pathname, event));
    return;
  }

  // Next.js RSC soft navigations: network with cache fallback; if uncached offline, let browser fall back to full navigation
  if (request.headers.get("RSC") === "1" || url.searchParams.has("_rsc")) {
    event.respondWith(
      fetch(request)
        .then(async (response) => {
          if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(request, response.clone());
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          const cached = await cache.match(request);
          if (cached) {
            return cached;
          }
          return Response.error();
        }),
    );
  }
});
