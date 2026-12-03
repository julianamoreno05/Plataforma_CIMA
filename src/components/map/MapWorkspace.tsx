"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FeatureCollection } from "geojson";
import { MapCanvas } from "@/components/map/MapCanvas";
import { LayerMetadataPanel } from "@/components/map/LayerMetadataPanel";
import { MapNoteModal } from "@/components/map/MapNoteModal";
import { MapSidebar } from "@/components/map/MapSidebar";
import {
  CAPAS_POR_MUNICIPIO,
  filterMunicipioCollection,
  getAvailableLayerIds,
} from "@/data/capas";
import { findMapLayer, INITIAL_LAYER_VISIBILITY } from "@/data/map-layers";
import { findMunicipio } from "@/data/municipios";
import { findPeriodo } from "@/data/territorios";
import { useAuthHydrated } from "@/hooks/use-auth-hydrated";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { loadMunicipioGeoJson } from "@/lib/municipio-cache";
import { getNotesDb, type NotaRecord } from "@/lib/notes-db";
import { precacheMunicipioTiles } from "@/lib/osm-tiles";
import { puede } from "@/lib/permisos";
import { useAssistantPanel } from "@/store/assistant-panel";
import { useAuthStore } from "@/store/auth-store";
import { useTerritorioStore } from "@/store/territorio-store";
import type { RolUsuario } from "@/types/auth";
import type { LayerFocus, LayerId, LayerSelection, MunicipioId, PeriodoId } from "@/types/map";

export function MapWorkspace() {
  const municipio = useTerritorioStore((state) => state.municipio);
  const periodo = useTerritorioStore((state) => state.periodo);
  const setMunicipio = useTerritorioStore((state) => state.setMunicipio);
  const setPeriodo = useTerritorioStore((state) => state.setPeriodo);

  const hydrated = useAuthHydrated();
  const online = useOnlineStatus();
  const session = useAuthStore((state) => state.session);
  const effectiveRol: RolUsuario = hydrated && session ? session.role : "visitante";
  const ambienteAutorizado =
    hydrated &&
    session?.role === "administrador" &&
    Boolean(session.ambienteAutorizado ?? true);
  const allowRestricted = puede(effectiveRol, "ver", "restringido", { ambienteAutorizado });

  const [rawCollection, setRawCollection] = useState<FeatureCollection>(
    () =>
      filterMunicipioCollection(
        CAPAS_POR_MUNICIPIO[municipio] ?? CAPAS_POR_MUNICIPIO.samana,
        periodo,
        "visitante",
        false,
        true,
      ),
  );
  const [visibility, setVisibility] = useState<Record<LayerId, boolean>>(() => ({
    ...INITIAL_LAYER_VISIBILITY,
  }));
  const [compareMode, setCompareMode] = useState(false);
  const [compareBlend, setCompareBlend] = useState(50);
  const [selection, setSelection] = useState<LayerSelection | null>(null);
  const [focus, setFocus] = useState<LayerFocus | null>(null);
  const [mobileLayersOpen, setMobileLayersOpen] = useState(false);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [pickPointMode, setPickPointMode] = useState(false);
  const [pickedPoint, setPickedPoint] = useState<{ lng: number; lat: number } | null>(null);
  const [savedNotes, setSavedNotes] = useState<NotaRecord[]>([]);
  const [notesRefreshToken, setNotesRefreshToken] = useState(0);
  const [precaching, setPrecaching] = useState(false);
  const [precacheProgress, setPrecacheProgress] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const focusToken = useRef(0);

  // Cargar y cachear únicamente el GeoJSON autorizado para este municipio y rol
  useEffect(() => {
    let active = true;
    const bundled = CAPAS_POR_MUNICIPIO[municipio] ?? CAPAS_POR_MUNICIPIO.samana;
    setRawCollection(
      filterMunicipioCollection(bundled, periodo, effectiveRol, ambienteAutorizado, true),
    );
    setSelection(null);

    void loadMunicipioGeoJson(municipio, effectiveRol, ambienteAutorizado).then((loaded) => {
      if (active) {
        setRawCollection(loaded);
      }
    });

    return () => {
      active = false;
    };
  }, [municipio, effectiveRol, ambienteAutorizado, periodo]);

  // Activar capa biocultural automáticamente cuando administrador en ambiente autorizado entra
  useEffect(() => {
    setVisibility((current) => ({
      ...current,
      biocultural: allowRestricted ? current.biocultural : false,
    }));
  }, [allowRestricted]);

  // Cargar notas guardadas para el municipio respetando permisos por rol y consentimiento
  useEffect(() => {
    let active = true;
    void getNotesDb()
      .notas.where("municipio")
      .equals(municipio)
      .toArray()
      .then((rows) => {
        if (!active) return;
        const filtered = rows.filter((nota) => {
          if (!nota.consentimiento) return false;
          if (!puede(effectiveRol, "ver", nota.claseDato, { ambienteAutorizado })) {
            return false;
          }
          if (nota.visibilidad === "privada") {
            return (
              effectiveRol === "administrador" ||
              Boolean(session && nota.usuarioId === session.id)
            );
          }
          return true;
        });
        setSavedNotes(filtered);
      })
      .catch(() => {
        if (active) setSavedNotes([]);
      });

    return () => {
      active = false;
    };
  }, [municipio, effectiveRol, ambienteAutorizado, session, notesRefreshToken]);

  // Cerrar paneles/modos activos con tecla Escape
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (pickPointMode) setPickPointMode(false);
      if (mobileLayersOpen) setMobileLayersOpen(false);
      if (compareMode) setCompareMode(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [pickPointMode, mobileLayersOpen, compareMode]);

  const collection = useMemo(
    () =>
      filterMunicipioCollection(
        rawCollection,
        periodo,
        effectiveRol,
        ambienteAutorizado,
        compareMode,
      ),
    [rawCollection, periodo, effectiveRol, ambienteAutorizado, compareMode],
  );

  const availableLayers = useMemo(
    () => getAvailableLayerIds(collection, effectiveRol, ambienteAutorizado),
    [collection, effectiveRol, ambienteAutorizado],
  );

  function toggleLayer(layerId: LayerId) {
    setVisibility((current) => ({ ...current, [layerId]: !current[layerId] }));
  }

  function selectLayer(layerId: LayerId) {
    focusToken.current += 1;
    setSelection({ layerId, featureName: null, detalle: null, demo: true });
    setFocus({ layerId, token: focusToken.current });
  }

  function selectFeature(
    layerId: LayerId,
    featureName: string,
    detalle?: string | null,
    demo?: boolean,
  ) {
    setSelection({ layerId, featureName, detalle: detalle ?? null, demo: Boolean(demo) });
  }

  function handleMunicipioChange(next: MunicipioId) {
    setSelection(null);
    setPickPointMode(false);
    setMunicipio(next);
  }

  function handlePeriodoChange(next: PeriodoId) {
    setSelection(null);
    setPeriodo(next);
  }

  function handlePickPoint(point: { lng: number; lat: number }) {
    setPickPointMode(false);
    setPickedPoint(point);
    setNoteModalOpen(true);
  }

  async function handlePrecacheZone() {
    if (!online || precaching) {
      return;
    }
    setPrecaching(true);
    setPrecacheProgress("0%");
    try {
      const result = await precacheMunicipioTiles(territoryInfo.bounds, (done, total) => {
        setPrecacheProgress(`${done}/${total}`);
      });
      setToast(
        `Zona ${territoryInfo.nombre} precargada (z9–z12): ${result.cached} nuevas, ${result.skipped} ya en caché.`,
      );
    } catch {
      setToast("No se pudo precargar el mapa base de esta zona.");
    } finally {
      setPrecaching(false);
      setPrecacheProgress(null);
    }
  }

  const selectedLayer = selection ? findMapLayer(selection.layerId) : undefined;
  const assistantOpen = useAssistantPanel((state) => state.open);
  const openAssistant = useAssistantPanel((state) => state.openPanel);
  const territoryInfo = findMunicipio(municipio);
  const periodoInfo = findPeriodo(periodo);

  return (
    <div className="relative flex h-full bg-background">
      {/* Desktop sidebar */}
      <div className="hidden h-full md:block">
        <MapSidebar
          municipio={municipio}
          periodo={periodo}
          visibility={visibility}
          selectedLayerId={selection?.layerId ?? null}
          availableLayers={availableLayers}
          rol={effectiveRol}
          ambienteAutorizado={ambienteAutorizado}
          onMunicipioChange={handleMunicipioChange}
          onPeriodoChange={handlePeriodoChange}
          onToggle={toggleLayer}
          onSelect={selectLayer}
          onPrecacheZone={() => void handlePrecacheZone()}
          precaching={precaching}
          precacheProgress={precacheProgress}
          online={online}
        />
      </div>

      {/* Mobile sidebar drawer */}
      {mobileLayersOpen ? (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div className="h-full bg-white shadow-xl">
            <MapSidebar
              municipio={municipio}
              periodo={periodo}
              visibility={visibility}
              selectedLayerId={selection?.layerId ?? null}
              availableLayers={availableLayers}
              rol={effectiveRol}
              ambienteAutorizado={ambienteAutorizado}
              onMunicipioChange={handleMunicipioChange}
              onPeriodoChange={handlePeriodoChange}
              onToggle={toggleLayer}
              onSelect={selectLayer}
              onPrecacheZone={() => void handlePrecacheZone()}
              precaching={precaching}
              precacheProgress={precacheProgress}
              online={online}
              onCloseMobile={() => setMobileLayersOpen(false)}
            />
          </div>
          <button
            type="button"
            aria-label="Cerrar capas"
            className="flex-1 bg-black/30"
            onClick={() => setMobileLayersOpen(false)}
          />
        </div>
      ) : null}

      <div className="relative min-w-0 flex-1">
        <MapCanvas
          municipio={municipio}
          collection={collection}
          visibility={visibility}
          focus={focus}
          compareMode={compareMode}
          compareBlend={compareBlend}
          pickPointMode={pickPointMode}
          notes={savedNotes}
          onPickPoint={handlePickPoint}
          onFeatureSelect={selectFeature}
        />

        {/* Top-left mobile layers button + territory badge + aviso de cobertura mínima */}
        <div className="pointer-events-none absolute top-4 left-4 z-10 flex max-w-[calc(100%-8rem)] flex-col items-start gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileLayersOpen(true)}
              className="pointer-events-auto flex min-h-[44px] items-center rounded-[10px] border border-line bg-white px-4 text-sm font-bold text-foreground shadow-md md:hidden"
            >
              Capas ({territoryInfo.nombre})
            </button>
            {!selectedLayer ? (
              <div className="hidden rounded-[10px] border border-line bg-white/95 px-3.5 py-2 text-xs shadow-sm backdrop-blur md:block">
                <span className="font-bold text-teal">{territoryInfo.nombre}</span>
                <span className="mx-1.5 text-muted">·</span>
                <span className="font-medium text-muted">
                  {compareMode ? "Comparando 2024-08 ↔ 2026-03" : periodoInfo.label}
                </span>
              </div>
            ) : null}
          </div>

          {territoryInfo.cobertura === "minimo" && !selectedLayer ? (
            <div
              role="status"
              className="pointer-events-auto rounded-[10px] border border-amber-300 bg-amber-50/95 px-3.5 py-2 text-xs font-bold text-amber-950 shadow-sm"
            >
              Datos de demostración: cobertura mínima
            </div>
          ) : null}
        </div>

        {/* Top-right action buttons */}
        <div className="absolute top-[4.5rem] right-16 left-4 z-20 flex flex-wrap justify-end gap-2 md:top-4 md:right-14 md:left-auto">
          <button
            type="button"
            aria-pressed={compareMode}
            onClick={() => setCompareMode((prev) => !prev)}
            className={`flex min-h-[44px] items-center rounded-[10px] border px-3 text-sm font-bold shadow-md ${
              compareMode
                ? "border-teal bg-teal-soft text-teal-dark"
                : "border-line bg-white text-foreground hover:bg-background"
            }`}
          >
            {compareMode ? "Cerrar comparación" : "Comparar fechas"}
          </button>
          <button
            type="button"
            aria-pressed={pickPointMode}
            onClick={() => {
              setSelection(null);
              setPickPointMode((prev) => !prev);
            }}
            className={`flex min-h-[44px] items-center rounded-[10px] border px-3 text-sm font-bold shadow-md ${
              pickPointMode
                ? "border-teal bg-teal-soft text-teal-dark"
                : "border-line bg-white text-foreground hover:bg-background"
            }`}
          >
            {pickPointMode ? "Cancelar punto" : "Agregar nota"}
          </button>
          <button
            type="button"
            onClick={() => {
              setPickPointMode(false);
              setPickedPoint(null);
              setNoteModalOpen(true);
            }}
            className="flex min-h-[44px] items-center rounded-[10px] border border-line bg-white px-3.5 text-sm font-bold text-foreground shadow-md hover:bg-background"
          >
            + Anotar
          </button>
          <button
            type="button"
            onClick={openAssistant}
            aria-expanded={assistantOpen}
            aria-controls="asistente-c1"
            className="flex min-h-[44px] items-center rounded-[10px] bg-teal px-4 text-sm font-bold text-white shadow-md hover:bg-teal-dark"
          >
            Asistente
          </button>
        </div>

        {/* Banner activo cuando el usuario está marcando un punto en el mapa */}
        {pickPointMode ? (
          <div
            role="status"
            className="absolute inset-x-4 top-32 z-20 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-teal bg-white/95 px-4 py-2.5 text-xs font-semibold text-teal-dark shadow-lg md:top-18"
          >
            <span>Haz clic en un punto del mapa para ubicar tu nota en {territoryInfo.nombre}.</span>
            <button
              type="button"
              onClick={() => setPickPointMode(false)}
              className="rounded-md border border-teal/30 px-2 py-1 text-xs font-bold hover:bg-teal-soft"
            >
              Cancelar
            </button>
          </div>
        ) : null}

        {/* Panel de comparación de dos periodos para la capa de cobertura */}
        {compareMode ? (
          <section
            aria-label="Comparación de cobertura entre dos periodos"
            className="absolute inset-x-4 bottom-4 z-20 mx-auto max-w-xl rounded-2xl border border-line bg-white/95 p-4 shadow-lg backdrop-blur"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wide text-teal">
                Comparación de cobertura · {territoryInfo.nombre}
              </p>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-950">
                Asociación, no causalidad
              </span>
            </div>

            <div className="mt-2.5">
              <label
                htmlFor="slider-comparacion-cobertura"
                className="flex items-center justify-between text-xs font-semibold text-foreground"
              >
                <span>Agosto 2024 ({100 - compareBlend}%)</span>
                <span>Marzo 2026 ({compareBlend}%)</span>
              </label>
              <input
                id="slider-comparacion-cobertura"
                type="range"
                min={0}
                max={100}
                step={5}
                value={compareBlend}
                onChange={(e) => setCompareBlend(Number(e.target.value))}
                className="mt-1.5 h-2 w-full cursor-pointer accent-teal"
              />
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setCompareBlend(0)}
                  className="min-h-[36px] rounded-lg border border-line bg-background px-3 text-xs font-semibold text-foreground hover:border-teal"
                >
                  Solo 2024-08
                </button>
                <button
                  type="button"
                  onClick={() => setCompareBlend(50)}
                  className="min-h-[36px] rounded-lg border border-line bg-background px-3 text-xs font-semibold text-foreground hover:border-teal"
                >
                  Mezcla 50/50
                </button>
                <button
                  type="button"
                  onClick={() => setCompareBlend(100)}
                  className="min-h-[36px] rounded-lg border border-line bg-background px-3 text-xs font-semibold text-foreground hover:border-teal"
                >
                  Solo 2026-03
                </button>
              </div>
            </div>

            <p className="mt-2.5 text-[11px] leading-4 text-muted">
              <strong className="text-foreground">Fuente:</strong> Datos de demostración · Coberturas Sentinel-2 / IDEAM ·{" "}
              <strong className="text-foreground">Fechas:</strong> 2024-08-12 vs 2026-03-04 ·{" "}
              <strong className="text-foreground">Resolución:</strong> 10 m.{" "}
              <strong className="text-foreground">Limitaciones:</strong> nubosidad &gt;20% reduce precisión; requiere verificación en campo.{" "}
              <strong className="text-amber-950">Asociación, no causalidad.</strong>
            </p>
          </section>
        ) : null}

        {toast ? (
          <div
            role="status"
            className="absolute right-4 bottom-12 z-20 flex items-center gap-3 rounded-xl border border-teal/30 bg-teal-soft px-4 py-3 text-sm font-semibold text-teal-dark shadow-lg"
          >
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Cerrar aviso"
              className="text-base leading-none"
            >
              ×
            </button>
          </div>
        ) : null}

        {selectedLayer ? (
          <LayerMetadataPanel
            layer={selectedLayer}
            municipioNombre={territoryInfo.nombre}
            cobertura={territoryInfo.cobertura}
            featureName={selection?.featureName ?? null}
            detalle={selection?.detalle ?? null}
            isDemo={selection?.demo ?? false}
            allowRestricted={allowRestricted}
            onClose={() => setSelection(null)}
          />
        ) : null}
      </div>

      {noteModalOpen ? (
        <MapNoteModal
          municipio={municipio}
          selectedPoint={pickedPoint}
          onClose={() => {
            setNoteModalOpen(false);
            setPickedPoint(null);
          }}
          onSaved={(msg) => {
            setToast(msg);
            setNotesRefreshToken((n) => n + 1);
          }}
        />
      ) : null}
    </div>
  );
}
