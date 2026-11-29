"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { isMunicipioId } from "@/data/municipios";
import { cacheMunicipioGeoJson } from "@/lib/municipio-cache";
import type { MunicipioId, PeriodoId } from "@/types/map";

interface TerritorioState {
  municipio: MunicipioId;
  periodo: PeriodoId;
  setMunicipio: (municipio: MunicipioId) => void;
  setPeriodo: (periodo: PeriodoId) => void;
}

export const useTerritorioStore = create<TerritorioState>()(
  persist(
    (set) => ({
      municipio: "samana",
      periodo: "2026-03",
      setMunicipio: (municipio) => {
        set({ municipio });
        void cacheMunicipioGeoJson(municipio);
      },
      setPeriodo: (periodo) => set({ periodo }),
    }),
    {
      name: "cima-territorio",
      onRehydrateStorage: () => (state) => {
        if (!state) {
          return;
        }
        const raw = state.municipio as string;
        const normalized: MunicipioId =
          raw === "ladorada" ? "la-dorada" : isMunicipioId(raw) ? raw : "samana";
        if (normalized !== state.municipio) {
          state.setMunicipio(normalized);
          return;
        }
        void cacheMunicipioGeoJson(normalized);
      },
    },
  ),
);
