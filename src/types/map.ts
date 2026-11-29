import type { FeatureCollection } from "geojson";

export type MunicipioId = "samana" | "norcasia" | "victoria" | "la-dorada";

export type CoberturaNivel = "completo" | "minimo";

export type PeriodoId = "2024-08" | "2026-03";

export type SensibilidadNivel = "abierto" | "comunitario" | "restringido";

export type LayerId = "cobertura" | "alertas" | "biodiversidad" | "biocultural";

export type LayerSwatch = "fill" | "point";

export type LngLatBoundsTuple = [[number, number], [number, number]];

export interface MunicipioInfo {
  id: MunicipioId;
  nombre: string;
  subtitulo: string;
  /** Coordenadas [lng, lat] aproximadas para MapLibre GL JS */
  centro: [number, number];
  /** Alias de centro para compatibilidad */
  center: [number, number];
  bounds: LngLatBoundsTuple;
  zoom: number;
  cobertura: CoberturaNivel;
  geojsonUrl: string;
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
  demo?: boolean;
}

export interface LayerFocus {
  layerId: LayerId;
  token: number;
}

export type TerritorialCollection = FeatureCollection;
