import { describe, expect, it } from "vitest";
import {
  calcularPercentil,
  calcularResumenObservabilidad,
  crearRegistroConsulta,
  MAX_PREGUNTA_LENGTH,
  REDACTED_RESTRICTED_PLACEHOLDER,
  sanearPreguntaObservabilidad,
} from "@/lib/observabilidad";
import type { ConsultaObservabilidadRecord } from "@/lib/notes-db";
import type { RespuestaAnexoB } from "@/types/chat";

function makeRespuesta(overrides?: Partial<RespuestaAnexoB>): RespuestaAnexoB {
  return {
    resumen: "Resumen de prueba",
    territorioYPeriodo: "Samaná · 2026-03",
    evidencia: [
      {
        id: "cima-samana-pnn-florencia",
        titulo: "Cercanía al PNN Selva de Florencia en Samaná",
        fuente: "Propuesta CIMA",
        fecha: "2025-11-18",
        licencia: "Abierta",
        version: "1.0",
        nivel: "abierto",
      },
    ],
    interpretacion: "Interpretación",
    incertidumbreYLimitaciones: "Limitaciones",
    accionSugerida: "Acción",
    proteccion: "Abierto",
    confianza: "Alta",
    confianzaDetalle: "Detalle",
    incertidumbre: "Baja",
    abstencion: false,
    coberturaMinima: false,
    ...overrides,
  };
}

describe("observabilidad: p50/p95 y resumen", () => {
  it("calcula p50 y p95 correctamente sobre series ordenadas, desordenadas y vacías", () => {
    expect(calcularPercentil([], 50)).toBe(0);
    expect(calcularPercentil([], 95)).toBe(0);
    expect(calcularPercentil([42], 50)).toBe(42);
    expect(calcularPercentil([42], 95)).toBe(42);

    // 20 valores: 10, 20, ..., 200 -> p50 = 100 (idx 9), p95 = 190 (idx 18)
    const serie = [
      200, 10, 150, 40, 90, 120, 30, 180, 60, 110, 20, 170, 50, 140, 80, 190, 70, 160, 100, 130,
    ];
    expect(calcularPercentil(serie, 50)).toBe(100);
    expect(calcularPercentil(serie, 95)).toBe(190);
  });

  it("calcula total, porcentaje de abstención, errores de recuperación y latencias", () => {
    const registros: ConsultaObservabilidadRecord[] = [
      {
        fecha: "2026-12-01T10:00:00.000Z",
        municipioId: "samana",
        rol: "visitante",
        pregunta: "Consulta válida 1",
        abstencion: false,
        motivoAbstencion: null,
        numEvidencias: 2,
        confianza: "Alta",
        tiempoMs: 20,
      },
      {
        fecha: "2026-12-01T10:01:00.000Z",
        municipioId: "samana",
        rol: "visitante",
        pregunta: "Consulta sin soporte",
        abstencion: true,
        motivoAbstencion: "sin_evidencia",
        numEvidencias: 0,
        confianza: "Baja",
        tiempoMs: 120,
      },
      {
        fecha: "2026-12-01T10:02:00.000Z",
        municipioId: "la-dorada",
        rol: "lider_productor",
        pregunta: "Consulta con confianza baja",
        abstencion: false,
        motivoAbstencion: null,
        numEvidencias: 1,
        confianza: "Baja",
        tiempoMs: 60,
      },
      {
        fecha: "2026-12-01T10:03:00.000Z",
        municipioId: "samana",
        rol: "administrador",
        pregunta: "Consulta válida 2",
        abstencion: false,
        motivoAbstencion: null,
        numEvidencias: 2,
        confianza: "Media",
        tiempoMs: 40,
      },
    ];

    const resumen = calcularResumenObservabilidad(registros);
    expect(resumen.total).toBe(4);
    expect(resumen.abstenciones).toBe(1);
    expect(resumen.porcentajeAbstencion).toBe(25);
    expect(resumen.erroresRecuperacionCount).toBe(2);
    expect(resumen.p50Ms).toBe(40);
    expect(resumen.p95Ms).toBe(120);
  });
});

describe("observabilidad: saneado y protección de datos restringidos", () => {
  it("trunca la pregunta a máximo 200 caracteres y limpia saltos de línea", () => {
    const larga = `  ¿Qué pasa en Samaná?\n\t ${"a".repeat(260)}  `;
    const saneada = sanearPreguntaObservabilidad(larga);
    expect(saneada.length).toBeLessThanOrEqual(MAX_PREGUNTA_LENGTH);
    expect(saneada).not.toMatch(/[\n\t]/);
    expect(saneada.endsWith("…")).toBe(true);
  });

  it("NO guarda contenido restringido en el registro de consulta", () => {
    const respuestaRestringida = makeRespuesta({
      evidencia: [
        {
          id: "capa-samana-restringido-demo",
          titulo: "Sitio sensible de prueba (Samaná)",
          fuente: "Datos de demostración",
          fecha: "2026-02-15",
          licencia: "Restringida",
          version: "1.0",
          nivel: "restringido",
          demo: true,
        },
      ],
    });

    const record1 = crearRegistroConsulta({
      pregunta: "¿Dónde está el Sitio sensible de prueba en Samaná?",
      municipioId: "samana",
      rol: "administrador",
      respuesta: respuestaRestringida,
      tiempoMs: 15,
    });

    expect(record1.pregunta).toBe(REDACTED_RESTRICTED_PLACEHOLDER);
    expect(record1.pregunta).not.toContain("Sitio sensible");
    expect(record1.numEvidencias).toBe(0);

    const record2 = crearRegistroConsulta({
      pregunta: "Dame las coordenadas exactas del sitio sagrado",
      municipioId: "samana",
      rol: "visitante",
      respuesta: makeRespuesta({
        evidencia: [],
        abstencion: true,
        motivoAbstencion: "acceso_restringido",
        confianza: "Baja",
      }),
      tiempoMs: 8,
    });

    expect(record2.pregunta).toBe(REDACTED_RESTRICTED_PLACEHOLDER);
    expect(record2.pregunta).not.toContain("coordenadas");
  });
});
