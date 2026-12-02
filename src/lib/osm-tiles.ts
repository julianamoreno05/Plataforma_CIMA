export const OSM_TILE_CACHE_NAME = "cima-osm-tiles-v1";
export const MAX_OSM_TILES = 500;
export const PRECACHE_MIN_ZOOM = 9;
export const PRECACHE_MAX_ZOOM = 12;
export const MAX_PRECACHE_TILES_PER_ZONE = 60;

export type LngLatBoundsTuple = [[number, number], [number, number]];

export interface TileCoord {
  z: number;
  x: number;
  y: number;
}

export function latLngToTile(lat: number, lng: number, zoom: number): TileCoord {
  const n = 2 ** zoom;
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n,
  );
  return {
    z: zoom,
    x: Math.max(0, Math.min(n - 1, x)),
    y: Math.max(0, Math.min(n - 1, y)),
  };
}

/**
 * Calcula las URLs de teselas OSM para un rectángulo geográfico limitado
 * estrictamente a los niveles de zoom 9 a 12 (política de uso de OSM, sin descargas masivas).
 */
export function getTileUrlsForBounds(
  bounds: LngLatBoundsTuple,
  minZoom = PRECACHE_MIN_ZOOM,
  maxZoom = PRECACHE_MAX_ZOOM,
): string[] {
  const safeMin = Math.max(PRECACHE_MIN_ZOOM, Math.min(PRECACHE_MAX_ZOOM, Math.floor(minZoom)));
  const safeMax = Math.max(safeMin, Math.min(PRECACHE_MAX_ZOOM, Math.floor(maxZoom)));
  const [[west, south], [east, north]] = bounds;
  const urls: string[] = [];

  for (let z = safeMin; z <= safeMax; z += 1) {
    const topLeft = latLngToTile(north, west, z);
    const bottomRight = latLngToTile(south, east, z);
    const minX = Math.min(topLeft.x, bottomRight.x);
    const maxX = Math.max(topLeft.x, bottomRight.x);
    const minY = Math.min(topLeft.y, bottomRight.y);
    const maxY = Math.max(topLeft.y, bottomRight.y);

    for (let x = minX; x <= maxX; x += 1) {
      for (let y = minY; y <= maxY; y += 1) {
        urls.push(`https://tile.openstreetmap.org/${z}/${x}/${y}.png`);
        if (urls.length >= MAX_PRECACHE_TILES_PER_ZONE) {
          return urls;
        }
      }
    }
  }

  return urls;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface PrecacheResult {
  total: number;
  cached: number;
  skipped: number;
  failed: number;
}

/**
 * Precarga de forma respetuosa (secuencial y limitada a zoom 9-12) las teselas OSM
 * del municipio seleccionado en el caché runtime del navegador.
 */
export async function precacheMunicipioTiles(
  bounds: LngLatBoundsTuple,
  onProgress?: (done: number, total: number) => void,
): Promise<PrecacheResult> {
  const urls = getTileUrlsForBounds(bounds, PRECACHE_MIN_ZOOM, PRECACHE_MAX_ZOOM);
  const total = urls.length;

  if (typeof window === "undefined" || !("caches" in window)) {
    return { total, cached: 0, skipped: total, failed: 0 };
  }

  const cache = await caches.open(OSM_TILE_CACHE_NAME);
  let cached = 0;
  let skipped = 0;
  let failed = 0;

  for (let i = 0; i < urls.length; i += 1) {
    const url = urls[i];
    try {
      const existing = await cache.match(url);
      if (existing) {
        skipped += 1;
      } else {
        const res = await fetch(url, { mode: "cors" }).catch(() =>
          fetch(url, { mode: "no-cors" }),
        );
        if (res.ok || res.type === "opaque") {
          await cache.put(url, res.clone());
          cached += 1;
        } else {
          failed += 1;
        }
        // Pausa breve para respetar la política de uso de teselas de OpenStreetMap
        await wait(120);
      }
    } catch {
      failed += 1;
    }
    onProgress?.(i + 1, total);
  }

  // Respetar tope máximo de 500 teselas en caché
  const keys = await cache.keys();
  if (keys.length > MAX_OSM_TILES) {
    const excess = keys.length - MAX_OSM_TILES;
    await Promise.all(keys.slice(0, excess).map((k) => cache.delete(k)));
  }

  return { total, cached, skipped, failed };
}

export function parseNotaCoords(coordenadas?: string): { lng: number; lat: number } | null {
  if (!coordenadas) {
    return null;
  }
  const parts = coordenadas.split(",").map((p) => Number(p.trim()));
  if (parts.length !== 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) {
    return null;
  }
  const [lat, lng] = parts;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return null;
  }
  return { lng, lat };
}
