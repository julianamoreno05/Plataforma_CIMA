"use client";

import { useEffect, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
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
import { formatDateTime } from "@/lib/format";
import { boundsForLayer } from "@/lib/geojson-bounds";
import type { ItemEstado, NotaRecord, NoteCategory, NoteVisibility } from "@/lib/notes-db";
import { parseNotaCoords } from "@/lib/osm-tiles";
import type { LayerFocus, LayerId, MunicipioId } from "@/types/map";
import "maplibre-gl/dist/maplibre-gl.css";

const QUERY_LAYER_IDS = [
  "cobertura-base-fill",
  "cobertura-fill",
  "biodiversidad-fill",
  "biocultural-fill",
  "alertas-circle",
];

const CATEGORIA_LABEL: Record<NoteCategory, string> = {
  ambiental: "Ambiental / Cobertura",
  productiva: "Productiva / Cultivo",
  biocultural: "Saber biocultural",
  alerta: "Alerta en campo",
  respuesta: "Respuesta guardada",
};

const ESTADO_LABEL: Record<ItemEstado, string> = {
  vigente: "Sincronizada (Vigente)",
  pendiente: "Pendiente de sincronizar",
  no_sincronizado: "No sincronizada",
};

const VISIBILIDAD_LABEL: Record<NoteVisibility, string> = {
  privada: "Solo yo (Privada)",
  organizacion: "Mi organización",
  publica: "Abierta al territorio",
};

export function createOfflineStyle(
  collection: FeatureCollection,
  visibility: Record<LayerId, boolean>,
): StyleSpecification {
  const layout = (layerId: LayerId) => ({
    visibility: visibility[layerId] ? ("visible" as const) : ("none" as const),
  });

  return {
    version: 8,
    sources: {
      "osm-base": {
        type: "raster",
        tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
        tileSize: 256,
        maxzoom: 19,
        attribution: "© OpenStreetMap contributors",
      },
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
        id: "osm-base-layer",
        type: "raster",
        source: "osm-base",
        paint: {
          "raster-opacity": 0.92,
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

function buildNotePopupContent(nota: NotaRecord): HTMLElement {
  const wrapper = document.createElement("div");
  wrapper.className = "space-y-1.5 text-xs text-[#1F2933]";

  const category = document.createElement("p");
  category.className = "font-bold uppercase tracking-wide text-[#0F766E]";
  category.textContent = CATEGORIA_LABEL[nota.categoria] ?? nota.categoria;
  wrapper.appendChild(category);

  const title = document.createElement("p");
  title.className = "text-sm font-bold text-[#1F2933]";
  title.textContent = nota.titulo;
  wrapper.appendChild(title);

  if (nota.contenido) {
    const body = document.createElement("p");
    body.className = "text-xs leading-snug text-[#475569]";
    body.textContent = nota.contenido;
    wrapper.appendChild(body);
  }

  const metaList = document.createElement("div");
  metaList.className = "space-y-0.5 border-t border-[#E2E8F0] pt-1.5 text-[11px] text-[#475569]";

  const dateRow = document.createElement("p");
  dateRow.textContent = `Fecha: ${formatDateTime(nota.updatedAt)}`;
  metaList.appendChild(dateRow);

  const statusRow = document.createElement("p");
  statusRow.textContent = `Estado: ${ESTADO_LABEL[nota.estado] ?? nota.estado}`;
  metaList.appendChild(statusRow);

  const visRow = document.createElement("p");
  visRow.textContent = `Visibilidad: ${VISIBILIDAD_LABEL[nota.visibilidad] ?? nota.visibilidad}`;
  metaList.appendChild(visRow);

  if (nota.coordenadas) {
    const coordRow = document.createElement("p");
    coordRow.textContent = `Coordenadas: ${nota.coordenadas}`;
    metaList.appendChild(coordRow);
  }

  wrapper.appendChild(metaList);
  return wrapper;
}

interface MapCanvasProps {
  municipio: MunicipioId;
  collection: FeatureCollection;
  visibility: Record<LayerId, boolean>;
  focus: LayerFocus | null;
  compareMode?: boolean;
  compareBlend?: number;
  pickPointMode?: boolean;
  notes?: NotaRecord[];
  onPickPoint?: (point: { lng: number; lat: number }) => void;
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
  pickPointMode = false,
  notes = [],
  onPickPoint,
  onFeatureSelect,
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const maplibreModuleRef = useRef<typeof import("maplibre-gl") | null>(null);
  const popupRef = useRef<Popup | null>(null);
  const noteMarkersRef = useRef<Marker[]>([]);
  const visibilityRef = useRef(visibility);
  const collectionRef = useRef(collection);
  const onFeatureSelectRef = useRef(onFeatureSelect);
  const pickPointModeRef = useRef(pickPointMode);
  const onPickPointRef = useRef(onPickPoint);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [fallbackSelectedNote, setFallbackSelectedNote] = useState<NotaRecord | null>(null);

  visibilityRef.current = visibility;
  collectionRef.current = collection;
  onFeatureSelectRef.current = onFeatureSelect;
  pickPointModeRef.current = pickPointMode;
  onPickPointRef.current = onPickPoint;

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
      maplibreModuleRef.current = maplibregl;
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

      map.on("click", (event) => handleClick(event, maplibregl.Popup));
      map.on("mousemove", handleMouseMove);

      map.on("load", () => {
        if (disposed || !map) {
          return;
        }
        map.fitBounds(initialTerritory.bounds, {
          padding: { top: 64, bottom: 64, left: 48, right: 48 },
          duration: 0,
          maxZoom: 12.5,
        });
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

      // Modo "Agregar nota": el siguiente clic fija el punto real (lng/lat)
      if (pickPointModeRef.current && onPickPointRef.current) {
        onPickPointRef.current({
          lng: event.lngLat.lng,
          lat: event.lngLat.lat,
        });
        return;
      }

      if (!current.isStyleLoaded()) {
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
      if (pickPointModeRef.current) {
        current.getCanvas().style.cursor = "crosshair";
        return;
      }
      if (!current.isStyleLoaded()) {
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
      for (const marker of noteMarkersRef.current) {
        marker.remove();
      }
      noteMarkersRef.current = [];
      for (const marker of markers) {
        marker.remove();
      }
      map?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Actualizar cursor inmediatamente al entrar o salir del modo de selección de punto
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) {
      return;
    }
    map.getCanvas().style.cursor = pickPointMode ? "crosshair" : "";
  }, [ready, pickPointMode]);

  // Cerrar popups abiertos con tecla Escape
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        popupRef.current?.remove();
        popupRef.current = null;
        setFallbackSelectedNote(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Renderizar marcadores de notas guardadas (filtradas previamente por permisos y consentimiento)
  useEffect(() => {
    const map = mapRef.current;
    const maplibregl = maplibreModuleRef.current;
    if (!ready || !map || !maplibregl) {
      return;
    }

    for (const marker of noteMarkersRef.current) {
      marker.remove();
    }
    noteMarkersRef.current = [];

    for (const nota of notes) {
      const coords = parseNotaCoords(nota.coordenadas);
      if (!coords) continue;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.testid = "map-note-marker";
      btn.setAttribute("aria-label", `Nota: ${nota.titulo}`);
      btn.title = nota.titulo;
      btn.className =
        "flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-[#0F766E] text-xs font-bold text-white shadow-md hover:bg-[#0B5C55] focus:outline-none focus:ring-2 focus:ring-[#0F766E]";
      btn.textContent = "N";

      btn.addEventListener("click", (event) => {
        event.stopPropagation();
        popupRef.current?.remove();
        popupRef.current = new maplibregl.Popup({
          closeButton: true,
          closeOnClick: false,
          maxWidth: "280px",
        })
          .setLngLat([coords.lng, coords.lat])
          .setDOMContent(buildNotePopupContent(nota))
          .addTo(map);
      });

      const marker = new maplibregl.Marker({ element: btn, anchor: "bottom" })
        .setLngLat([coords.lng, coords.lat])
        .addTo(map);

      noteMarkersRef.current.push(marker);
    }
  }, [ready, notes]);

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

  function handleFallbackCanvasClick(event: ReactMouseEvent<HTMLDivElement>) {
    if (mapRef.current || !pickPointMode || !onPickPoint) {
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const rx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const ry = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
    const [[west, south], [east, north]] = findMunicipio(municipio).bounds;
    const lng = west + rx * (east - west);
    const lat = north - ry * (north - south);
    onPickPoint({ lng, lat });
  }

  const territoryBounds = findMunicipio(municipio).bounds;

  return (
    <div
      data-testid="map-canvas-surface"
      onClick={handleFallbackCanvasClick}
      className={`relative h-full w-full ${pickPointMode ? "cursor-crosshair" : ""}`}
    >
      <div ref={containerRef} className="h-full w-full" />

      {/* Marcadores accesibles de respaldo si WebGL no está disponible (p. ej. headless CI) */}
      {failed && notes.length > 0 ? (
        <div className="pointer-events-none absolute inset-0 z-10">
          {notes.map((nota) => {
            const coords = parseNotaCoords(nota.coordenadas);
            if (!coords) return null;
            const [[west, south], [east, north]] = territoryBounds;
            const leftPct = Math.max(8, Math.min(92, ((coords.lng - west) / (east - west)) * 100));
            const topPct = Math.max(15, Math.min(85, ((north - coords.lat) / (north - south)) * 100));
            return (
              <button
                key={nota.id}
                type="button"
                data-testid="map-note-marker"
                aria-label={`Nota: ${nota.titulo}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setFallbackSelectedNote(nota);
                }}
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                className="pointer-events-auto absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[#0F766E] text-xs font-bold text-white shadow-md"
              >
                N
              </button>
            );
          })}
        </div>
      ) : null}

      {failed && fallbackSelectedNote ? (
        <div
          role="dialog"
          aria-label={`Detalle de nota ${fallbackSelectedNote.titulo}`}
          className="absolute bottom-14 left-4 z-20 w-72 rounded-xl border border-line bg-white p-3.5 text-xs shadow-lg"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="font-bold uppercase tracking-wide text-teal">
              {CATEGORIA_LABEL[fallbackSelectedNote.categoria] ?? fallbackSelectedNote.categoria}
            </p>
            <button
              type="button"
              aria-label="Cerrar detalle de nota"
              onClick={() => setFallbackSelectedNote(null)}
              className="text-sm font-bold text-muted"
            >
              ×
            </button>
          </div>
          <p className="mt-1 text-sm font-bold text-foreground">{fallbackSelectedNote.titulo}</p>
          <p className="mt-1 text-muted">{fallbackSelectedNote.contenido}</p>
          <div className="mt-2 space-y-0.5 border-t border-line pt-1.5 text-[11px] text-muted">
            <p>Fecha: {formatDateTime(fallbackSelectedNote.updatedAt)}</p>
            <p>Estado: {ESTADO_LABEL[fallbackSelectedNote.estado] ?? fallbackSelectedNote.estado}</p>
            <p>
              Visibilidad:{" "}
              {VISIBILIDAD_LABEL[fallbackSelectedNote.visibilidad] ??
                fallbackSelectedNote.visibilidad}
            </p>
            {fallbackSelectedNote.coordenadas ? (
              <p>Coordenadas: {fallbackSelectedNote.coordenadas}</p>
            ) : null}
          </div>
        </div>
      ) : null}

      {failed ? (
        <div
          role="alert"
          className="pointer-events-none absolute inset-x-4 top-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
        >
          No se pudo inicializar el lienzo del mapa en este navegador. Las notas, archivos y el asistente siguen disponibles.
        </div>
      ) : null}

      {/* Atribución obligatoria visible del mapa base OpenStreetMap */}
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
        className="absolute right-2 bottom-2 z-10 rounded bg-white/90 px-2 py-0.5 text-[11px] font-medium text-[#1F2933] shadow-sm hover:underline"
      >
        © OpenStreetMap contributors
      </a>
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
