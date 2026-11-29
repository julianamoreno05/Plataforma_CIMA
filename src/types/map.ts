import type { FeatureCollection } from "geojson";

export type MunicipioId = "samana" | "norcasia" | "victoria" | "ladorada";

export type PeriodoId = "2024-08" | "2026-03";

export type SensibilidadNivel = "abierto" | "comunitario" | "restringido";

export type LayerId = "cobertura" | "alertas" | "biodiversidad" | "biocultural";

export type LayerSwatch = "fill" | "point";

export interface MunicipioInfo {
  id: MunicipioId;
  nombre: string;
  subtitulo: string;
  center: [number, number];
  zoom: number;
  organizaciones: string[];
  resumen: string;
}

export interface PeriodoInfo {
  id: PeriodoId;
  label: string;
  fechaReferencia: string;
  descripcion: string;
}

export interface MapLayerDefinition {
  id: LayerId;
  label: string;
  fuente: string;
  fecha: string;
  escala: string;
  unidad: string;
  sensibilidad: SensibilidadNivel;
  limitaciones: string;
  color: string;
  swatch: LayerSwatch;
}

export interface LayerSelection {
  layerId: LayerId;
  featureName: string | null;
  detalle?: string | null;
}

export interface LayerFocus {
  layerId: LayerId;
  token: number;
}

export type TerritorialCollection = FeatureCollection;
