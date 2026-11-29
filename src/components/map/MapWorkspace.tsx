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
import { loadMunicipioGeoJson } from "@/lib/municipio-cache";
import { useAssistantPanel } from "@/store/assistant-panel";
import { useAuthStore } from "@/store/auth-store";
import { useTerritorioStore } from "@/store/territorio-store";
import type { LayerFocus, LayerId, LayerSelection, MunicipioId, PeriodoId } from "@/types/map";

export function MapWorkspace() {
  const municipio = useTerritorioStore((state) => state.municipio);
  const periodo = useTerritorioStore((state) => state.periodo);
  const setMunicipio = useTerritorioStore((state) => state.setMunicipio);
  const setPeriodo = useTerritorioStore((state) => state.setPeriodo);

  const hydrated = useAuthHydrated();
  const session = useAuthStore((state) => state.session);
  const allowRestricted = hydrated && session !== null;

  const [rawCollection, setRawCollection] = useState<FeatureCollection>(
    () => CAPAS_POR_MUNICIPIO[municipio] ?? CAPAS_POR_MUNICIPIO.samana,
  );
  const [visibility, setVisibility] = useState(INITIAL_LAYER_VISIBILITY);
  const [selection, setSelection] = useState<LayerSelection | null>(null);
  const [focus, setFocus] = useState<LayerFocus | null>(null);
  const [mobileLayersOpen, setMobileLayersOpen] = useState(false);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const focusToken = useRef(0);

  // Cargar y cachear en cima-data-v1 únicamente el GeoJSON del municipio elegido
  useEffect(() => {
    let active = true;
    setRawCollection(CAPAS_POR_MUNICIPIO[municipio] ?? CAPAS_POR_MUNICIPIO.samana);
    setSelection(null);

    void loadMunicipioGeoJson(municipio).then((loaded) => {
      if (active) {
        setRawCollection(loaded);
      }
    });

    return () => {
      active = false;
    };
  }, [municipio]);

  const collection = useMemo(
    () => filterMunicipioCollection(rawCollection, periodo, allowRestricted),
    [rawCollection, periodo, allowRestricted],
  );

  const availableLayers = useMemo(
    () => getAvailableLayerIds(collection),
    [collection],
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
    setMunicipio(next);
  }

  function handlePeriodoChange(next: PeriodoId) {
    setSelection(null);
    setPeriodo(next);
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
          allowRestricted={allowRestricted}
          onMunicipioChange={handleMunicipioChange}
          onPeriodoChange={handlePeriodoChange}
          onToggle={toggleLayer}
          onSelect={selectLayer}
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
              allowRestricted={allowRestricted}
              onMunicipioChange={handleMunicipioChange}
              onPeriodoChange={handlePeriodoChange}
              onToggle={toggleLayer}
              onSelect={selectLayer}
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
                <span className="font-medium text-muted">{periodoInfo.label}</span>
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
        <div className="absolute top-4 right-14 z-20 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setNoteModalOpen(true)}
            className="flex min-h-[44px] items-center rounded-[10px] border border-line bg-white px-4 text-sm font-bold text-foreground shadow-md hover:bg-background"
          >
            + Anotar
          </button>
          <button
            type="button"
            onClick={openAssistant}
            aria-expanded={assistantOpen}
            aria-controls="asistente-c1"
            className="flex min-h-[44px] items-center rounded-[10px] bg-teal px-5 text-sm font-bold text-white shadow-md hover:bg-teal-dark"
          >
            Asistente
          </button>
        </div>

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
          onClose={() => setNoteModalOpen(false)}
          onSaved={(msg) => setToast(msg)}
        />
      ) : null}
    </div>
  );
}
