import { getNotesDb, type ConsultaObservabilidadRecord } from "@/lib/notes-db";
import type { RolUsuario } from "@/types/auth";
import type { RespuestaAnexoB } from "@/types/chat";
import type { MunicipioId } from "@/types/map";

export const MAX_PREGUNTA_LENGTH = 200;
export const REDACTED_RESTRICTED_PLACEHOLDER =
  "[Consulta omitida por referencia a datos restringidos]";

const RESTRICTED_CONTENT_PATTERNS: readonly RegExp[] = [
  /sitio\s+sensible/i,
  /patrimonio\s+biocultural/i,
  /coordenadas?\s+exactas?/i,
  /ubicacion(es)?\s+(exacta|sensible|secreta|privada)/i,
  /sitio(s)?\s+sagrado(s)?/i,
  /datos?\s+restringidos?/i,
  /gps\s+exacto/i,
];

function normalizeForMatch(value: string): string {
  return value
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function contieneContenidoRestringido(
  pregunta: string,
  respuesta?: Pick<RespuestaAnexoB, "evidencia" | "motivoAbstencion">,
): boolean {
  if (respuesta?.motivoAbstencion === "acceso_restringido") {
    return true;
  }
  if (respuesta?.evidencia?.some((item) => item.nivel === "restringido")) {
    return true;
  }
  const normalized = normalizeForMatch(pregunta);
  return RESTRICTED_CONTENT_PATTERNS.some((pattern) => pattern.test(normalized));
}

/**
 * Sanea y trunca la pregunta a 200 caracteres como máximo.
 * Si involucra datos de nivel restringido, sustituye el texto por un marcador neutro.
 */
export function sanearPreguntaObservabilidad(
  pregunta: string,
  respuesta?: Pick<RespuestaAnexoB, "evidencia" | "motivoAbstencion">,
): string {
  if (contieneContenidoRestringido(pregunta, respuesta)) {
    return REDACTED_RESTRICTED_PLACEHOLDER;
  }

  const cleaned = pregunta
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length <= MAX_PREGUNTA_LENGTH) {
    return cleaned;
  }
  return `${cleaned.slice(0, MAX_PREGUNTA_LENGTH - 1)}…`;
}

export function crearRegistroConsulta(params: {
  pregunta: string;
  municipioId: MunicipioId;
  rol: RolUsuario;
  respuesta: RespuestaAnexoB;
  tiempoMs: number;
  fecha?: string;
}): ConsultaObservabilidadRecord {
  const tieneRestringido = contieneContenidoRestringido(params.pregunta, params.respuesta);
  const evidenciasNoRestringidas = params.respuesta.evidencia.filter(
    (e) => e.nivel !== "restringido",
  ).length;

  return {
    fecha: params.fecha ?? new Date().toISOString(),
    municipioId: params.municipioId,
    rol: params.rol,
    pregunta: sanearPreguntaObservabilidad(params.pregunta, params.respuesta),
    abstencion: params.respuesta.abstencion,
    motivoAbstencion: params.respuesta.motivoAbstencion ?? null,
    numEvidencias: tieneRestringido ? evidenciasNoRestringidas : params.respuesta.evidencia.length,
    confianza: params.respuesta.confianza,
    tiempoMs: Math.max(0, Math.round(params.tiempoMs)),
  };
}

/**
 * Escribe en IndexedDB (Dexie v3 `consultas`) de forma tolerante a fallos:
 * si falla la escritura, nunca interrumpe la respuesta al usuario.
 */
export async function registrarConsultaObservabilidad(
  record: ConsultaObservabilidadRecord,
): Promise<boolean> {
  try {
    await getNotesDb().consultas.add(record);
    return true;
  } catch {
    return false;
  }
}

/**
 * Calcula un percentil (ej. p50 o p95) sobre una serie de latencias en milisegundos
 * usando el método de rango más cercano (nearest-rank) sobre valores ordenados.
 */
export function calcularPercentil(valores: readonly number[], percentil: number): number {
  const valid = valores
    .filter((v) => typeof v === "number" && Number.isFinite(v) && v >= 0)
    .sort((a, b) => a - b);

  if (valid.length === 0) {
    return 0;
  }

  const clamped = Math.max(0, Math.min(100, percentil));
  if (clamped === 0) {
    return Math.round(valid[0]);
  }
  const index = Math.ceil((clamped / 100) * valid.length) - 1;
  const safeIndex = Math.max(0, Math.min(valid.length - 1, index));
  return Math.round(valid[safeIndex]);
}

export interface ResumenObservabilidad {
  total: number;
  abstenciones: number;
  porcentajeAbstencion: number;
  erroresRecuperacionCount: number;
  p50Ms: number;
  p95Ms: number;
}

export function esErrorRecuperacion(record: ConsultaObservabilidadRecord): boolean {
  return record.numEvidencias === 0 || record.confianza === "Baja";
}

export function calcularResumenObservabilidad(
  consultas: readonly ConsultaObservabilidadRecord[],
): ResumenObservabilidad {
  const total = consultas.length;
  if (total === 0) {
    return {
      total: 0,
      abstenciones: 0,
      porcentajeAbstencion: 0,
      erroresRecuperacionCount: 0,
      p50Ms: 0,
      p95Ms: 0,
    };
  }

  const abstenciones = consultas.filter((c) => c.abstencion).length;
  const erroresRecuperacionCount = consultas.filter(esErrorRecuperacion).length;
  const tiempos = consultas.map((c) => c.tiempoMs);

  return {
    total,
    abstenciones,
    porcentajeAbstencion: Math.round((abstenciones / total) * 100),
    erroresRecuperacionCount,
    p50Ms: calcularPercentil(tiempos, 50),
    p95Ms: calcularPercentil(tiempos, 95),
  };
}
