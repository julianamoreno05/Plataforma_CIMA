import type { CorpusNivel } from "@/data/corpus";

export const INCERTIDUMBRE_NIVELES = ["Baja", "Media", "Alta"] as const;

export type Incertidumbre = (typeof INCERTIDUMBRE_NIVELES)[number];

export const CONFIANZA_NIVELES = ["Baja", "Media", "Alta"] as const;

export type ConfianzaNivel = (typeof CONFIANZA_NIVELES)[number];

export type ChatRole = "user" | "assistant" | "notice";

export type MotivoAbstencion =
  | "sin_evidencia"
  | "fuera_de_alcance"
  | "acceso_restringido"
  | "inyeccion_prompt";

export interface EvidenciaFuente {
  id: string;
  titulo: string;
  fuente: string;
  fecha: string;
  licencia: string;
  version: string;
  nivel: CorpusNivel;
  demo?: boolean;
}

/**
 * Estructura de respuesta del Anexo B de la Propuesta CIMA.
 */
export interface RespuestaAnexoB {
  resumen: string;
  territorioYPeriodo: string;
  evidencia: EvidenciaFuente[];
  interpretacion: string;
  incertidumbreYLimitaciones: string;
  accionSugerida: string;
  proteccion: string;
  confianza: ConfianzaNivel;
  confianzaDetalle: string;
  incertidumbre: Incertidumbre;
  abstencion: boolean;
  motivoAbstencion?: MotivoAbstencion;
  coberturaMinima: boolean;
}

export interface RagResponse {
  texto: string;
  fuentes: string[];
  incertidumbre: Incertidumbre;
}

export interface ChatMessageRecord {
  id?: number;
  role: ChatRole;
  texto: string;
  fuentes: string[];
  incertidumbre: Incertidumbre | null;
  createdAt: string;
}
