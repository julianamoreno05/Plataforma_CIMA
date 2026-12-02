import { describe, expect, it, vi } from "vitest";

vi.mock("maplibre-gl/dist/maplibre-gl.css", () => ({}));

import { createOfflineStyle } from "@/components/map/MapCanvas";
import { INITIAL_LAYER_VISIBILITY } from "@/data/map-layers";
import { findMunicipio } from "@/data/municipios";
import {
  getTileUrlsForBounds,
  MAX_PRECACHE_TILES_PER_ZONE,
  parseNotaCoords,
} from "@/lib/osm-tiles";

describe("Mapa base OpenStreetMap y utilidades de teselas/coordenadas", () => {
  it("limita las teselas precargadas a zoom 9-12 y nunca excede el tope por zona", () => {
    const samana = findMunicipio("samana");
    const urls = getTileUrlsForBounds(samana.bounds, 5, 18);

    expect(urls.length).toBeGreaterThan(0);
    expect(urls.length).toBeLessThanOrEqual(MAX_PRECACHE_TILES_PER_ZONE);

    for (const url of urls) {
      expect(url).toMatch(/^https:\/\/tile\.openstreetmap\.org\/(9|10|11|12)\/\d+\/\d+\.png$/);
    }
  });

  it("parsea coordenadas 'lat, lng' válidas y rechaza cadenas inválidas", () => {
    expect(parseNotaCoords("5.41234, -74.99123")).toEqual({ lat: 5.41234, lng: -74.99123 });
    expect(parseNotaCoords("invalido")).toBeNull();
    expect(parseNotaCoords("95, -74.9")).toBeNull();
    expect(parseNotaCoords(undefined)).toBeNull();
  });

  it("createOfflineStyle incluye fuente raster OSM con atribución debajo de las capas GeoJSON", () => {
    const style = createOfflineStyle(
      { type: "FeatureCollection", features: [] },
      INITIAL_LAYER_VISIBILITY,
    );

    const osmSource = style.sources["osm-base"];
    expect(osmSource).toBeDefined();
    expect(osmSource.type).toBe("raster");
    if (osmSource.type === "raster") {
      expect(osmSource.attribution).toContain("© OpenStreetMap contributors");
    }

    const layerIds = style.layers.map((l) => l.id);
    const osmIdx = layerIds.indexOf("osm-base-layer");
    const limiteIdx = layerIds.indexOf("limite-fill");
    const coberturaIdx = layerIds.indexOf("cobertura-fill");

    expect(osmIdx).toBeGreaterThan(0);
    expect(osmIdx).toBeLessThan(limiteIdx);
    expect(limiteIdx).toBeLessThan(coberturaIdx);
  });
});
