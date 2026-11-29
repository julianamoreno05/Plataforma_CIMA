import { findMunicipio, MUNICIPIOS } from "@/data/municipios";
import type { PeriodoId, PeriodoInfo } from "@/types/map";

export { findMunicipio, MUNICIPIOS };

export const PERIODOS: readonly PeriodoInfo[] = [
  {
    id: "2026-03",
    label: "Marzo 2026 (Actual)",
    fechaReferencia: "2026-03-04",
    descripcion: "Corte más reciente con alertas comunitarias y monitoreo satelital Sentinel-2.",
  },
  {
    id: "2024-08",
    label: "Agosto 2024 (Línea base)",
    fechaReferencia: "2024-08-12",
    descripcion: "Línea base histórica para comparar cambios de cobertura vegetal y alertas.",
  },
] as const;

export function findPeriodo(id: PeriodoId): PeriodoInfo {
  return PERIODOS.find((p) => p.id === id) ?? PERIODOS[0];
}
