"use client";

import type { FeatureCollection } from "geojson";
import { CAPAS_POR_MUNICIPIO, filterMunicipioCollection } from "@/data/capas";
import { findMunicipio } from "@/data/municipios";
import { puede } from "@/lib/permisos";
import type { RolUsuario } from "@/types/auth";
import type { MunicipioId } from "@/types/map";

export const DATA_CACHE_NAME = "cima-data-v1";
const RESTRICTED_GEOJSON_BY_MUNICIPIO: Partial<Record<MunicipioId, string>> = {
  samana: "/api/capas/restringida/samana",
};

/**
 * Guarda en la caché `cima-data-v1` únicamente el GeoJSON autorizado del municipio elegido.
 * Nunca descarga ni cachea la capa restringida si el rol no tiene permiso.
 */
export async function cacheMunicipioGeoJson(
  municipioId: MunicipioId,
  rol: RolUsuario | null = "visitante",
  ambienteAutorizado = false,
): Promise<FeatureCollection | null> {
  if (typeof window === "undefined") {
    return null;
  }

  const info = findMunicipio(municipioId);
  const targetUrl = info.geojsonUrl;
  const allowRestricted = puede(rol, "descargar", "restringido", { ambienteAutorizado });

  if (!("caches" in window)) {
    return null;
  }

  try {
    const cache = await window.caches.open(DATA_CACHE_NAME);

    // Eliminar GeoJSON de otros municipios y cualquier capa restringida previa
    const keys = await cache.keys();
    await Promise.all(
      keys
        .filter((request) => {
          const path = new URL(request.url).pathname;
          return path !== targetUrl || path.includes("restringido");
        })
        .map((request) => cache.delete(request)),
    );

    let baseCollection: FeatureCollection | null = null;

    if (navigator.onLine) {
      const response = await fetch(targetUrl, { cache: "no-cache" });
      if (response.ok) {
        const raw = (await response.json()) as FeatureCollection;
        // Guardar en caché solo los features autorizados para este rol
        const filteredForCache = filterMunicipioCollection(
          raw,
          "2026-03",
          rol,
          false,
          true,
        );
        await cache.put(
          targetUrl,
          new Response(JSON.stringify(filteredForCache), {
            headers: { "Content-Type": "application/geo+json" },
          }),
        );
        baseCollection = filteredForCache;
      }
    }

    if (!baseCollection) {
      const cached = await cache.match(targetUrl);
      if (cached) {
        const raw = (await cached.json()) as FeatureCollection;
        baseCollection = filterMunicipioCollection(raw, "2026-03", rol, false, true);
      }
    }

    // Solo si el rol es administrador en ambiente autorizado se descarga la capa restringida
    // (sin guardarla en la caché persistente del Service Worker).
    if (allowRestricted && baseCollection) {
      const restrictedUrl = RESTRICTED_GEOJSON_BY_MUNICIPIO[municipioId];
      if (restrictedUrl && navigator.onLine) {
        const restrictedRes = await fetch(restrictedUrl, {
          cache: "no-store",
          headers: { "x-cima-rol": "administrador", "x-cima-ambiente": "autorizado" },
        });
        if (restrictedRes.ok) {
          const restrictedData = (await restrictedRes.json()) as FeatureCollection;
          return {
            type: "FeatureCollection",
            features: [...baseCollection.features, ...restrictedData.features],
          };
        }
      }
    }

    return baseCollection;
  } catch {
    return null;
  }
}

export async function loadMunicipioGeoJson(
  municipioId: MunicipioId,
  rol: RolUsuario | null = "visitante",
  ambienteAutorizado = false,
): Promise<FeatureCollection> {
  const fromCache = await cacheMunicipioGeoJson(municipioId, rol, ambienteAutorizado);
  if (fromCache) {
    return fromCache;
  }
  const bundled = CAPAS_POR_MUNICIPIO[municipioId] ?? CAPAS_POR_MUNICIPIO.samana;
  return filterMunicipioCollection(bundled, "2026-03", rol, ambienteAutorizado, true);
}
