"use client";

import { useEffect, useRef, useState } from "react";
import type { FeatureCollection } from "geojson";
import type {
  GeoJSONSource,
  Map as MapLibreMap,
  MapLayerMouseEvent,
  Marker,
  Popup,
  StyleSpecification,
} from "maplibre-gl";
import { findMapLayer, MAP_LAYERS } from "@/data/map-layers";
import { findMunicipio, MUNICIPIOS } from "@/data/municipios";
import { boundsForLayer } from "@/lib/geojson-bounds";
import type { LayerFocus, LayerId, MunicipioId } from "@/types/map";
import "maplibre-gl/dist/maplibre-gl.css";

const QUERY_LAYER_IDS = [
  "cobertura-base-fill",
  "cobertura-fill",
  "biodiversidad-fill",
  "biocultural-fill",
  "alertas-circle",
];

function createOfflineStyle(
  collection: FeatureCollection,
  visibility: Record<LayerId, boolean>,
): StyleSpecification {
  const layout = (layerId: LayerId) => ({
    visibility: visibility[layerId] ? ("visible" as const) : ("none" as const),
  });

  return {
    version: 8,
    sources: {
      "capas-territorio": {
        type: "geojson",
        data: collection,
      },
    },
    layers: [
      {
        id: "fondo-local",
        type: "background",
        paint: {
          "background-color": "#F6F7F6",
        },
      },
      {
        id: "limite-fill",
        type: "fill",
        source: "capas-territorio",
        filter: ["==", ["get", "capa"], "limite"],
        paint: {
          "fill-color": "#0F766E",
          "fill-opacity": 0.06,
        },
      },
      {
        id: "limite-line",
        type: "line",
        source: "capas-territorio",
        filter: ["==", ["get", "capa"], "limite"],
        paint: {
          "line-color": "#0F766E",
          "line-width": 2,
          "line-dasharray": [4, 3],
        },
      },
      {
        id: "cobertura-base-fill",
        type: "fill",
        source: "capas-territorio",
        filter: [
          "all",
          ["==", ["get", "capa"], "cobertura"],
          ["==", ["get", "periodo"], "2024-08"],
        ],
        layout: layout("cobertura"),
        paint: { "fill-color": "#0F766E", "fill-opacity": 0.35 },
      },
      {
        id: "cobertura-base-line",
        type: "line",
        source: "capas-territorio",
        filter: [
          "all",
          ["==", ["get", "capa"], "cobertura"],
          ["==", ["get", "periodo"], "2024-08"],
        ],
        layout: layout("cobertura"),
        paint: { "line-color": "#0B5C55", "line-width": 1.5, "line-dasharray": [3, 2] },
      },
      {
        id: "cobertura-fill",
        type: "fill",
        source: "capas-territorio",
        filter: [
          "all",
          ["==", ["get", "capa"], "cobertura"],
          ["!=", ["get", "periodo"], "2024-08"],
        ],
        layout: layout("cobertura"),
        paint: { "fill-color": "#2F7D4B", "fill-opacity": 0.42 },
      },
      {
        id: "cobertura-line",
        type: "line",
        source: "capas-territorio",
        filter: [
          "all",
          ["==", ["get", "capa"], "cobertura"],
          ["!=", ["get", "periodo"], "2024-08"],
        ],
        layout: layout("cobertura"),
        paint: { "line-color": "#1F5C36", "line-width": 1.5 },
      },
      {
        id: "biodiversidad-fill",
        type: "fill",
        source: "capas-territorio",
        filter: ["==", ["get", "capa"], "biodiversidad"],
        layout: layout("biodiversidad"),
        paint: { "fill-color": "#0F766E", "fill-opacity": 0.36 },
      },
      {
        id: "biodiversidad-line",
        type: "line",
        source: "capas-territorio",
        filter: ["==", ["get", "capa"], "biodiversidad"],
        layout: layout("biodiversidad"),
        paint: { "line-color": "#0B5C55", "line-width": 1.8 },
      },
      {
        id: "biocultural-fill",
        type: "fill",
        source: "capas-territorio",
        filter: ["==", ["get", "capa"], "biocultural"],
        layout: layout("biocultural"),
        paint: { "fill-color": "#7C3AED", "fill-opacity": 0.32 },
      },
      {
        id: "biocultural-line",
        type: "line",
        source: "capas-territorio",
        filter: ["==", ["get", "capa"], "biocultural"],
        layout: layout("biocultural"),
        paint: { "line-color": "#5B21B6", "line-width": 1.8, "line-dasharray": [2, 2] },
      },
      {
        id: "alertas-circle",
        type: "circle",
        source: "capas-territorio",
        filter: ["==", ["get", "capa"], "alertas"],
        layout: layout("alertas"),
        paint: {
          "circle-radius": 8,
          "circle-color": "#D97706",
          "circle-stroke-color": "#FFFFFF",
          "circle-stroke-width": 2.5,
        },
      },
    ],
  };
}

function buildPopupContent(
  layerLabel: string,
  nombre: string,
  detalle: string | null,
  isDemo: boolean,
): HTMLElement {
  const wrapper = document.createElement("div");
  wrapper.className = "space-y-1 text-xs text-[#1F2933]";

  const badge = document.createElement("p");
  badge.className = "font-bold uppercase tracking-wide text-[#0F766E]";
  badge.textContent = isDemo ? `${layerLabel} · Datos de demostración` : layerLabel;
  wrapper.appendChild(badge);

  const title = document.createElement("p");
  title.className = "text-sm font-bold text-[#1F2933]";
  title.textContent = nombre;
  wrapper.appendChild(title);

  if (detalle) {
    const desc = document.createElement("p");
    desc.className = "text-xs leading-snug text-[#475569]";
    desc.textContent = detalle;
    wrapper.appendChild(desc);
  }

  return wrapper;
}

interface MapCanvasProps {
  municipio: MunicipioId;
  collection: FeatureCollection;
  visibility: Record<LayerId, boolean>;
  focus: LayerFocus | null;
  compareMode?: boolean;
  compareBlend?: number;
  onFeatureSelect: (
    layerId: LayerId,
    featureName: string,
    detalle?: string | null,
    demo?: boolean,
  ) => void;
}

export function MapCanvas({
  municipio,
  collection,
  visibility,
  focus,
  compareMode = false,
  compareBlend = 100,
  onFeatureSelect,
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const popupRef = useRef<Popup | null>(null);
  const visibilityRef = useRef(visibility);
  const collectionRef = useRef(collection);
  const onFeatureSelectRef = useRef(onFeatureSelect);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  visibilityRef.current = visibility;
  collectionRef.current = collection;
  onFeatureSelectRef.current = onFeatureSelect;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    let disposed = false;
    let map: MapLibreMap | null = null;
    let observer: ResizeObserver | null = null;
    const markers: Marker[] = [];
    const initialTerritory = findMunicipio(municipio);

    void (async () => {
      const maplibregl = await import("maplibre-gl");
      if (disposed) {
        return;
      }

      maplibregl.setWorkerUrl("/maplibre-gl-worker.js");

      map = new maplibregl.Map({
        container,
        style: createOfflineStyle(collectionRef.current, visibilityRef.current),
        center: initialTerritory.centro,
        zoom: initialTerritory.zoom,
        attributionControl: false,
        locale: {
          "NavigationControl.ZoomIn": "Acercar",
          "NavigationControl.ZoomOut": "Alejar",
          "NavigationControl.ResetBearing": "Restablecer norte",
        },
      });
      map.addControl(new maplibregl.NavigationControl({ showCompass: true }), "top-right");
      map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");
      mapRef.current = map;

      // Marcadores HTML para referencia territorial sin capas de texto ni glyphs remotos
      for (const item of MUNICIPIOS) {
        const el = document.createElement("div");
        el.className =
          "pointer-events-none rounded-full border border-[#0F766E]/30 bg-white/95 px-2.5 py-0.5 text-xs font-bold text-[#1F2933] shadow-sm";
        el.textContent = item.nombre;
        const marker = new maplibregl.Marker({ element: el, anchor: "center" })
          .setLngLat(item.centro)
          .addTo(map);
        markers.push(marker);
      }

      map.on("load", () => {
        if (disposed || !map) {
          return;
        }
        map.fitBounds(initialTerritory.bounds, {
          padding: { top: 64, bottom: 64, left: 48, right: 48 },
          duration: 0,
          maxZoom: 12.5,
        });
        map.on("click", (event) => handleClick(event, maplibregl.Popup));
        map.on("mousemove", handleMouseMove);
        setReady(true);
      });

      observer = new ResizeObserver(() => {
        map?.resize();
      });
      observer.observe(container);
    })().catch(() => {
      if (!disposed) {
        setFailed(true);
      }
    });

    function handleClick(
      event: MapLayerMouseEvent,
      PopupClass: typeof import("maplibre-gl").Popup,
    ) {
      const current = mapRef.current;
      if (!current) {
        return;
      }
      const features = current.queryRenderedFeatures(event.point, { layers: QUERY_LAYER_IDS });
      const feature = features[0];
      const capa = feature?.properties?.capa;
      if (typeof capa !== "string") {
        return;
      }
      const layer = findMapLayer(capa);
      if (!layer) {
        return;
      }
      const nombre =
        typeof feature?.properties?.nombre === "string"
          ? feature.properties.nombre
          : layer.label;
      const detalle =
        typeof feature?.properties?.detalle === "string"
          ? feature.properties.detalle
          : null;
      const isDemo = Boolean(feature?.properties?.demo);

      popupRef.current?.remove();
      popupRef.current = new PopupClass({ closeButton: true, maxWidth: "260px" })
        .setLngLat(event.lngLat)
        .setDOMContent(buildPopupContent(layer.label, nombre, detalle, isDemo))
        .addTo(current);

      onFeatureSelectRef.current(layer.id, nombre, detalle, isDemo);
    }

    function handleMouseMove(event: MapLayerMouseEvent) {
      const current = mapRef.current;
      if (!current) {
        return;
      }
      const features = current.queryRenderedFeatures(event.point, { layers: QUERY_LAYER_IDS });
      current.getCanvas().style.cursor = features.length > 0 ? "pointer" : "";
    }

    return () => {
      disposed = true;
      observer?.disconnect();
      popupRef.current?.remove();
      popupRef.current = null;
      for (const marker of markers) {
        marker.remove();
      }
      map?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Actualizar datos GeoJSON cuando cambia municipio, periodo o permisos
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) {
      return;
    }
    const source = map.getSource("capas-territorio") as GeoJSONSource | undefined;
    if (source) {
      source.setData(collection);
    }
  }, [ready, collection]);

  // Ajustar encuadre con fitBounds al cambiar de municipio
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) {
      return;
    }
    popupRef.current?.remove();
    const info = findMunicipio(municipio);
    map.fitBounds(info.bounds, {
      padding: { top: 64, bottom: 64, left: 48, right: 48 },
      duration: 700,
      maxZoom: 12.5,
    });
  }, [ready, municipio]);

  // Actualizar visibilidad de capas
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) {
      return;
    }
    for (const layer of MAP_LAYERS) {
      const value = visibility[layer.id] ? "visible" : "none";
      for (const layerId of styleLayerIds(layer.id)) {
        if (map.getLayer(layerId)) {
          map.setLayoutProperty(layerId, "visibility", value);
        }
      }
    }
  }, [ready, visibility]);

  // Ajustar opacidad al deslizar comparación de cobertura (2024-08 vs 2026-03)
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) {
      return;
    }
    const ratio = Math.max(0, Math.min(1, compareBlend / 100));
    if (compareMode) {
      if (map.getLayer("cobertura-base-fill")) {
        map.setPaintProperty("cobertura-base-fill", "fill-opacity", 0.45 * (1 - ratio));
      }
      if (map.getLayer("cobertura-fill")) {
        map.setPaintProperty("cobertura-fill", "fill-opacity", 0.45 * ratio);
      }
    } else {
      if (map.getLayer("cobertura-base-fill")) {
        map.setPaintProperty("cobertura-base-fill", "fill-opacity", 0.42);
      }
      if (map.getLayer("cobertura-fill")) {
        map.setPaintProperty("cobertura-fill", "fill-opacity", 0.42);
      }
    }
  }, [ready, compareMode, compareBlend]);

  // Enfocar límites de una capa al seleccionarla
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !focus) {
      return;
    }
    const bounds = boundsForLayer(collection, focus.layerId);
    if (!bounds) {
      return;
    }
    map.fitBounds(bounds, {
      padding: { top: 72, bottom: 72, left: 48, right: 48 },
      duration: 700,
      maxZoom: 13,
    });
  }, [ready, focus, collection]);

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      {failed ? (
        <div
          role="alert"
          className="absolute inset-x-4 top-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
        >
          No se pudo inicializar el lienzo del mapa en este navegador. Las notas, archivos y el asistente siguen disponibles.
        </div>
      ) : null}
    </div>
  );
}

function styleLayerIds(layerId: LayerId): string[] {
  if (layerId === "alertas") {
    return ["alertas-circle"];
  }
  if (layerId === "cobertura") {
    return ["cobertura-base-fill", "cobertura-base-line", "cobertura-fill", "cobertura-line"];
  }
  return [`${layerId}-fill`, `${layerId}-line`];
}
