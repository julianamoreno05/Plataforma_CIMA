import test from "node:test";
import assert from "node:assert/strict";
import {
  GLOSARIO_CIMA,
  segmentarConGlosario,
  traducirAlerta,
  traducirIndice,
  traducirMapaCambio,
  traducirProbabilidad,
  traducirRespuestaAnexoB,
  type TraduccionCotidiana,
} from "../traductor.ts";
import type { RespuestaAnexoB } from "../../types/chat.ts";

function assertPreservesCoreRules(
  result: TraduccionCotidiana,
  expected: {
    unidad: string;
    escala: string;
    periodo: string;
    incertidumbre: string;
    limitaciones: string;
  },
) {
  assert.ok(result.textoCompleto.includes(expected.unidad), "Debe preservar la unidad");
  assert.ok(result.textoCompleto.includes(expected.escala), "Debe preservar la escala");
  assert.ok(result.textoCompleto.includes(expected.periodo), "Debe preservar el periodo");
  assert.ok(
    result.textoCompleto.includes(expected.incertidumbre),
    "Debe preservar la incertidumbre",
  );
  assert.ok(
    result.textoCompleto.includes(expected.limitaciones),
    "Debe preservar las limitaciones",
  );

  // Siempre incluye "No usar para"
  assert.match(result.noUsarPara, /no usar para/i);
  assert.ok(
    result.textoCompleto.includes(result.noUsarPara),
    "El texto completo debe incluir el aviso 'No usar para…'",
  );

  // Nunca convierte recomendación en orden
  assert.doesNotMatch(result.textoCompleto, /\bobligatoriamente\b|\bordeno\b|\bimperativo\b/i);
  assert.match(result.textoCompleto, /no es una orden/i);
}

test("GLOSARIO_CIMA tiene al menos 30 términos completos", () => {
  assert.ok(
    GLOSARIO_CIMA.length >= 30,
    `Se esperan al menos 30 términos y hay ${GLOSARIO_CIMA.length}`,
  );
  const ids = new Set<string>();
  for (const entry of GLOSARIO_CIMA) {
    assert.ok(entry.id.trim().length > 0);
    assert.ok(!ids.has(entry.id), `ID duplicado en glosario: ${entry.id}`);
    ids.add(entry.id);
    assert.ok(entry.termino.trim().length > 0);
    assert.ok(entry.definicion.trim().length > 10);
    assert.ok(entry.ejemploTerritorial.trim().length > 10);
    assert.ok(entry.relacionados.length >= 1);
  }
});

test("traducirIndice preserva unidad, escala, periodo, incertidumbre, limitaciones y 'No usar para…'", () => {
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
  assertPreservesCoreRules(result, input);
});

test("traducirProbabilidad nunca convierte probabilidad en certeza", () => {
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
  assertPreservesCoreRules(result, input);
  assert.match(result.textoPrincipal, /no una certeza/i);
  assert.doesNotMatch(result.textoPrincipal, /ocurrirá con seguridad|100% seguro|garantizado/i);
});

test("traducirAlerta preserva metadatos y nunca convierte recomendación en orden", () => {
  const input = {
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
  const result = traducirAlerta(input);
  assertPreservesCoreRules(result, input);
  assert.match(result.textoPrincipal, /verificación en campo/i);
});

test("traducirMapaCambio preserva periodo base, actual y todas las salvaguardas", () => {
  const input = {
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
  const result = traducirMapaCambio(input);
  assertPreservesCoreRules(result, input);
  assert.ok(result.textoPrincipal.includes("2024-08"));
  assert.ok(result.textoPrincipal.includes("2026-03"));
});

test("traducirRespuestaAnexoB mantiene integridad de la respuesta del asistente", () => {
  const anexo: RespuestaAnexoB = {
    resumen:
      "En La Dorada, la Propuesta CIMA documenta temperaturas superiores a 35 °C y un 54 % de suelos sobreutilizados según referencia IGAC 2017.",
    territorioYPeriodo: "La Dorada · 2026-03",
    evidencia: [
      {
        id: "cima-la-dorada-clima-suelos",
        titulo: "Temperatura y sobreutilización de suelos en La Dorada",
        fuente: "Propuesta CIMA (referencia IGAC 2017)",
        fecha: "2025-11-18",
        licencia: "Abierta",
        version: "1.0",
        nivel: "abierto",
      },
    ],
    interpretacion: "Referencia documental que requiere contraste en campo.",
    incertidumbreYLimitaciones: "Confianza Media; datos de referencia regional.",
    accionSugerida: "Revisar las capas en el mapa y anotar observaciones locales.",
    proteccion: "Clase de datos derivada: abierto.",
    confianza: "Media",
    confianzaDetalle: "Puntaje BM25 3.40 con 1 fuente.",
    incertidumbre: "Media",
    abstencion: false,
    coberturaMinima: true,
  };

  const result = traducirRespuestaAnexoB(anexo);
  assertPreservesCoreRules(result, result.detallesTecnicosPreservados);
  assert.ok(result.textoCompleto.includes("35 °C"));
  assert.ok(result.textoCompleto.includes("54 %"));
});

test("segmentarConGlosario subraya términos del glosario sin alterar el texto original", () => {
  const sample = "Sentinel-2 a 10 m y CHIRPS permiten evaluar cobertura con baja incertidumbre.";
  const segmentos = segmentarConGlosario(sample);
  const reconstruido = segmentos.map((s) => s.contenido).join("");
  assert.equal(reconstruido, sample);

  const terminos = segmentos.filter((s) => s.tipo === "termino").map((s) => s.entrada.id);
  assert.ok(terminos.includes("sentinel-2"));
  assert.ok(terminos.includes("chirps"));
  assert.ok(terminos.includes("cobertura"));
  assert.ok(terminos.includes("incertidumbre"));
});
