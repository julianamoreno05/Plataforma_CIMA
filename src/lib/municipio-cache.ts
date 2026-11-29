"use client";

import type { FeatureCollection } from "geojson";
import { CAPAS_POR_MUNICIPIO } from "@/data/capas";
import { findMunicipio } from "@/data/municipios";
import type { MunicipioId } from "@/types/map";

export const DATA_CACHE_NAME = "cima-data-v1";

/**
 * Guarda en la caché `cima-data-v1` únicamente el GeoJSON del municipio elegido,
 * eliminando los GeoJSON de otros municipios para ahorrar espacio offline.
 */
export async function cacheMunicipioGeoJson(
  municipioId: MunicipioId,
): Promise<FeatureCollection | null> {
  if (typeof window === "undefined") {
    return null;
  }

  const info = findMunicipio(municipioId);
  const targetUrl = info.geojsonUrl;

  if (!("caches" in window)) {
    return null;
  }

  try {
    const cache = await window.caches.open(DATA_CACHE_NAME);

    // Eliminar GeoJSON de otros municipios para mantener solo el municipio activo
    const keys = await cache.keys();
    await Promise.all(
      keys
        .filter((request) => new URL(request.url).pathname !== targetUrl)
        .map((request) => cache.delete(request)),
    );

    if (navigator.onLine) {
      const response = await fetch(targetUrl, { cache: "no-cache" });
      if (response.ok) {
        await cache.put(targetUrl, response.clone());
        return (await response.json()) as FeatureCollection;
      }
    }

    const cached = await cache.match(targetUrl);
    if (cached) {
      return (await cached.json()) as FeatureCollection;
    }
  } catch {
    // Fallback a caché existente o datos embebidos
    try {
      const cache = await window.caches.open(DATA_CACHE_NAME);
      const cached = await cache.match(targetUrl);
      if (cached) {
        return (await cached.json()) as FeatureCollection;
      }
    } catch {
      return null;
    }
  }

  return null;
}

export async function loadMunicipioGeoJson(
  municipioId: MunicipioId,
): Promise<FeatureCollection> {
  const fromCache = await cacheMunicipioGeoJson(municipioId);
  if (fromCache) {
    return fromCache;
  }
  return CAPAS_POR_MUNICIPIO[municipioId] ?? CAPAS_POR_MUNICIPIO.samana;
}
