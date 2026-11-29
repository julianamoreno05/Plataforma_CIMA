"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { isMunicipioId } from "@/data/municipios";
import { cacheMunicipioGeoJson } from "@/lib/municipio-cache";
import { useAuthStore } from "@/store/auth-store";
import type { MunicipioId, PeriodoId } from "@/types/map";

function cacheForCurrentSession(municipio: MunicipioId) {
  const session = useAuthStore.getState().session;
  const rol = session?.role ?? "visitante";
  const ambienteAutorizado =
    session?.role === "administrador" && Boolean(session.ambienteAutorizado ?? true);
  void cacheMunicipioGeoJson(municipio, rol, ambienteAutorizado);
}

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
        cacheForCurrentSession(municipio);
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
        cacheForCurrentSession(normalized);
      },
    },
  ),
);
