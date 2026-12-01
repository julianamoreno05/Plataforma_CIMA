import packageJson from "../../package.json";
import { CAPAS_FECHA, CAPAS_VERSION } from "@/data/capas";
import { CORPUS_VERSION } from "@/data/corpus";
import type { MunicipioId } from "@/types/map";

export const APP_VERSION: string = packageJson.version;

export const COMMIT: string = process.env.NEXT_PUBLIC_COMMIT_SHA?.trim() || "dev";

export { CAPAS_FECHA, CAPAS_VERSION, CORPUS_VERSION };

export function getCapaVersion(municipioId: MunicipioId): string {
  return CAPAS_VERSION[municipioId] ?? CAPAS_VERSION.samana;
}

export function getCapaFecha(municipioId: MunicipioId): string {
  return CAPAS_FECHA[municipioId] ?? CAPAS_FECHA.samana;
}

