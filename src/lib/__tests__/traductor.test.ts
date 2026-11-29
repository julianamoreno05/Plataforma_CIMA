import { describe, expect, it } from "vitest";
import {
  GLOSARIO_CIMA,
  segmentarConGlosario,
  traducirAlerta,
  traducirIndice,
  traducirMapaCambio,
  traducirProbabilidad,
  traducirRespuestaAnexoB,
  type TraduccionCotidiana,
} from "@/lib/traductor";
import type { RespuestaAnexoB } from "@/types/chat";

function expectCoreRulesPreserved(
  result: TraduccionCotidiana,
  expected: {
    unidad: string;
    escala: string;
    periodo: string;
    incertidumbre: string;
    limitaciones: string;
  },
) {
  expect(result.textoCompleto).toContain(expected.unidad);
  expect(result.textoCompleto).toContain(expected.escala);
  expect(result.textoCompleto).toContain(expected.periodo);
  expect(result.textoCompleto).toContain(expected.incertidumbre);
  expect(result.textoCompleto).toContain(expected.limitaciones);
  expect(result.noUsarPara).toMatch(/no usar para/i);
  expect(result.textoCompleto).toContain(result.noUsarPara);
  expect(result.textoCompleto).not.toMatch(/\bobligatoriamente\b|\bordeno\b|\bimperativo\b/i);
  expect(result.textoCompleto).toMatch(/no es una orden/i);
}

describe("traductor C3", () => {
  it("contiene al menos 30 términos completos en el glosario", () => {
    expect(GLOSARIO_CIMA.length).toBeGreaterThanOrEqual(30);
    const ids = new Set<string>();
    for (const entry of GLOSARIO_CIMA) {
      expect(ids.has(entry.id)).toBe(false);
      ids.add(entry.id);
      expect(entry.termino.trim().length).toBeGreaterThan(0);
      expect(entry.definicion.trim().length).toBeGreaterThan(10);
      expect(entry.ejemploTerritorial.trim().length).toBeGreaterThan(10);
      expect(entry.relacionados.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("traducirIndice preserva unidad, escala, periodo, incertidumbre, limitaciones y 'No usar para…'", () => {
    const input = {
      territorio: "Samaná",
      periodo: "2026-03",
      unidad: "índice adimensional (-1 a 1)",
      escala: "10 m (Sentinel-2)",
      incertidumbre: "Media",
      limitaciones: "Cobertura nubosa >20% reduce precisión",
      nombreIndice: "NDVI",
      valor: "0,68",
      lectura: "la vegetación se observa vigorosa en las zonas despejadas",
      sugerencia: "revisar el mapa junto con recorridos locales",
    };
    const result = traducirIndice(input);
    expectCoreRulesPreserved(result, input);
  });

  it("traducirProbabilidad nunca convierte probabilidad en certeza", () => {
    const input = {
      territorio: "La Dorada",
      periodo: "2026-03",
      unidad: "mm/día (GPM IMERG)",
      escala: "Regional",
      incertidumbre: "Media",
      limitaciones: "Estimación satelital con latencia < 3 h",
      evento: "lluvias intensas en la cuenca",
      nivelProbabilidad: "moderada",
      sugerencia: "mantener seguimiento comunitario de niveles de agua",
    };
    const result = traducirProbabilidad(input);
    expectCoreRulesPreserved(result, input);
    expect(result.textoPrincipal).toMatch(/no una certeza/i);
    expect(result.textoPrincipal).not.toMatch(/ocurrirá con seguridad|100% seguro|garantizado/i);
  });

  it("traducirAlerta y traducirMapaCambio preservan todas las salvaguardas", () => {
    const alertaInput = {
      territorio: "Norcasia",
      periodo: "2026-03",
      unidad: "eventos reportados",
      escala: "Veredal",
      incertidumbre: "Alta",
      limitaciones: "Datos de demostración pendientes de verificación en campo",
      tipoAlerta: "presión ambiental",
      descripcion: "posible afectación por minería ilegal",
      sugerencia: "validar en campo con organizaciones locales",
    };
    expectCoreRulesPreserved(traducirAlerta(alertaInput), alertaInput);

    const cambioInput = {
      territorio: "Victoria",
      periodo: "2024-08 a 2026-03",
      periodoBase: "2024-08",
      periodoActual: "2026-03",
      unidad: "clases de cobertura",
      escala: "4,77 m (Planet NICFI)",
      incertidumbre: "Media",
      limitaciones: "Comparación preliminar sin validación en terreno",
      cambioObservado: "expansión de aguacate Hass en laderas",
      sugerencia: "contrastar ambos cortes en el visor",
    };
    const resCambio = traducirMapaCambio(cambioInput);
    expectCoreRulesPreserved(resCambio, cambioInput);
    expect(resCambio.textoPrincipal).toContain("2024-08");
    expect(resCambio.textoPrincipal).toContain("2026-03");
  });

  it("traducirRespuestaAnexoB y segmentarConGlosario preservan contenido sin alterarlo", () => {
    const anexo: RespuestaAnexoB = {
      resumen:
        "En La Dorada, la Propuesta CIMA documenta temperaturas superiores a 35 °C y un 54 % de suelos sobreutilizados según referencia IGAC 2017.",
      territorioYPeriodo: "La Dorada · 2026-03",
      evidencia: [],
      interpretacion: "Referencia documental que requiere contraste en campo.",
      incertidumbreYLimitaciones: "Confianza Media; datos de referencia regional.",
      accionSugerida: "Revisar las capas en el mapa.",
      proteccion: "Clase de datos derivada: abierto.",
      confianza: "Media",
      confianzaDetalle: "Puntaje BM25 3.40.",
      incertidumbre: "Media",
      abstencion: false,
      coberturaMinima: true,
    };
    const res = traducirRespuestaAnexoB(anexo);
    expectCoreRulesPreserved(res, res.detallesTecnicosPreservados);

    const sample = "Sentinel-2 a 10 m y CHIRPS permiten evaluar cobertura con baja incertidumbre.";
    const segmentos = segmentarConGlosario(sample);
    expect(segmentos.map((s) => s.contenido).join("")).toBe(sample);
    const ids = segmentos.filter((s) => s.tipo === "termino").map((s) => s.entrada.id);
    expect(ids).toContain("sentinel-2");
    expect(ids).toContain("chirps");
  });
});
