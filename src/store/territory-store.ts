import { create } from "zustand";
import type { MunicipioId, PeriodoId } from "@/types/map";

interface TerritoryState {
  municipio: MunicipioId;
  periodo: PeriodoId;
  setMunicipio: (municipio: MunicipioId) => void;
  setPeriodo: (periodo: PeriodoId) => void;
}

export const useTerritoryStore = create<TerritoryState>((set) => ({
  municipio: "samana",
  periodo: "2026-03",
  setMunicipio: (municipio) => set({ municipio }),
  setPeriodo: (periodo) => set({ periodo }),
}));
