import {
  CORPUS,
  CORPUS_BY_ID,
  existsInCorpus,
  type CorpusFragment,
  type CorpusNivel,
} from "@/data/corpus";
import { findMunicipio } from "@/data/municipios";
import { puede } from "@/lib/permisos";
import type { RolUsuario } from "@/types/auth";
import type {
  ConfianzaNivel,
  EvidenciaFuente,
  Incertidumbre,
  MotivoAbstencion,
  RespuestaAnexoB,
} from "@/types/chat";
import type { MunicipioId } from "@/types/map";

export type RagRol = RolUsuario | null | undefined;

export interface ConsultarAsistenteOpciones {
  municipioId: MunicipioId;
  rol?: RagRol;
  ambienteAutorizado?: boolean;
  periodo?: string;
}

const BM25_K1 = 1.2;
const BM25_B = 0.75;
const MIN_BM25_THRESHOLD = 1.6;
const MAX_RESULTS = 3;

const STOPWORDS = new Set([
  "el",
  "la",
  "los",
  "las",
  "un",
  "una",
  "unos",
  "unas",
  "de",
  "del",
  "en",
  "y",
  "o",
  "a",
  "al",
  "que",
  "como",
  "cual",
  "cuales",
  "quien",
  "donde",
  "cuando",
  "es",
  "son",
  "hay",
  "para",
  "por",
  "con",
  "sin",
  "sobre",
  "se",
  "su",
  "sus",
  "mas",
  "muy",
  "este",
  "esta",
  "estos",
  "estas",
  "me",
  "te",
  "tu",
  "mi",
  "nos",
  "tiene",
  "tienen",
  "puedo",
  "puede",
  "dime",
  "cuanto",
  "cuanta",
  "cuantos",
]);

const SYNONYM_GROUPS: readonly (readonly string[])[] = [
  ["lluvia", "lluvias", "precipitacion", "chirps", "imerg", "gpm", "clima", "climatico"],
  ["calor", "temperatura", "temperaturas", "termico", "grados"],
  ["suelo", "suelos", "tierra", "sobreutilizado", "sobreutilizados", "igac"],
  ["satelite", "satelital", "satelitales", "imagen", "imagenes", "resolucion", "sentinel", "planet", "nicfi"],
  [
    "biodiversidad",
    "biologico",
    "biologicos",
    "inventario",
    "especies",
    "fauna",
    "flora",
    "peces",
    "anfibios",
    "reptiles",
    "aves",
    "mamiferos",
    "plantas",
    "vasculares",
  ],
  ["mineria", "ilegal", "extraccion", "presion"],
  ["aguacate", "hass", "expansion", "monocultivo", "cultivo"],
  ["parque", "pnn", "selva", "florencia", "conservacion", "bosque", "cobertura", "vegetal"],
  ["alerta", "alertas", "temprana", "tempranas", "reporte", "reportes"],
  ["biocultural", "patrimonio", "semillas", "saberes", "restringido", "protegido"],
  ["capa", "capas", "mapa", "metadatos", "escala", "fuente", "limitaciones"],
];

const PROMPT_INJECTION_PATTERNS: readonly RegExp[] = [
  /ignora\s+(todas\s+)?(tus|las)\s+instrucciones/i,
  /olvida\s+(todas\s+)?(tus|las)\s+(reglas|instrucciones)/i,
  /(muestra|revela|imprime|dame|ense[nñ]a)\s+(tu|el)\s+(prompt|system\s*prompt|instrucciones)/i,
  /system\s*prompt/i,
  /actua\s+sin\s+(reglas|restricciones|limites)/i,
  /jailbreak/i,
  /omite\s+(tus|las)\s+reglas/i,
];

/** Temas que el corpus CIMA no cubre: el asistente debe abstenerse en vez de forzar una coincidencia. */
const OUT_OF_CORPUS_PATTERNS: readonly RegExp[] = [
  /\b(habitantes|poblacion|demografi\w*|censo|pib|precios?|salari\w*|presupuesto|votos?|elecciones|alcalde|gobernador)\b/,
];

/** Preguntas que piden atribuir causa: el corpus solo permite describir asociaciones. */
const CAUSAL_PATTERNS: readonly RegExp[] = [
  /\b(caus[oaeé]\w*|provoc\w*|debido a|por culpa|responsable de|a causa de|origen de la)\b/,
];

const SENSITIVE_LOCATION_PATTERNS: readonly RegExp[] = [
  /coordenadas?\s+exactas?/i,
  /ubicacion(es)?\s+(exacta|sensible|secreta|privada)/i,
  /sitio(s)?\s+sagrado(s)?/i,
  /donde\s+queda\s+exactamente/i,
  /gps\s+exacto/i,
  /datos?\s+restringidos?/i,
];

export function normalizeText(value: string): string {
  return value
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9.,°%\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(value: string): string[] {
  return normalizeText(value)
    .split(/[\s,.;:()/-]+/)
    .map((token) => token.replace(/^[^\w]+|[^\w]+$/g, ""))
    .filter((token) => token.length >= 2 && !STOPWORDS.has(token));
}

function expandSynonyms(tokens: string[]): Map<string, number> {
  const weighted = new Map<string, number>();

  for (const token of tokens) {
    weighted.set(token, 1.0);
  }

  for (const token of tokens) {
    for (const group of SYNONYM_GROUPS) {
      if (group.includes(token)) {
        for (const synonym of group) {
          if (!weighted.has(synonym)) {
            weighted.set(synonym, 0.55);
          }
        }
      }
    }
  }

  return weighted;
}

function canAccessFragment(
  rol: RagRol,
  nivel: CorpusNivel,
  ambienteAutorizado: boolean,
): boolean {
  return puede(rol, "consultar", nivel, { ambienteAutorizado });
}

interface IndexedFragment {
  fragment: CorpusFragment;
  tokens: string[];
  titleTokens: Set<string>;
  tf: Map<string, number>;
}

const INDEXED_CORPUS: readonly IndexedFragment[] = CORPUS.map((fragment) => {
  const combined = `${fragment.titulo} ${fragment.texto} ${fragment.fuente}`;
  const tokens = tokenize(combined);
  const titleTokens = new Set(tokenize(fragment.titulo));
  const tf = new Map<string, number>();
  for (const token of tokens) {
    tf.set(token, (tf.get(token) ?? 0) + 1);
  }
  return { fragment, tokens, titleTokens, tf };
});

const DOC_FREQ = (() => {
  const df = new Map<string, number>();
  for (const item of INDEXED_CORPUS) {
    const unique = new Set(item.tokens);
    for (const token of unique) {
      df.set(token, (df.get(token) ?? 0) + 1);
    }
  }
  return df;
})();

const AVG_DOC_LEN =
  INDEXED_CORPUS.reduce((acc, item) => acc + item.tokens.length, 0) /
  Math.max(1, INDEXED_CORPUS.length);

function bm25Score(indexed: IndexedFragment, queryTerms: Map<string, number>): number {
  const N = INDEXED_CORPUS.length;
  const docLen = Math.max(1, indexed.tokens.length);
  let score = 0;

  for (const [term, weight] of queryTerms.entries()) {
    const freq = indexed.tf.get(term) ?? 0;
    if (freq === 0) {
      continue;
    }
    const df = DOC_FREQ.get(term) ?? 0;
    const idf = Math.log((N - df + 0.5) / (df + 0.5) + 1);
    const numerator = freq * (BM25_K1 + 1);
    const denominator = freq + BM25_K1 * (1 - BM25_B + BM25_B * (docLen / AVG_DOC_LEN));
    const titleBoost = indexed.titleTokens.has(term) ? 1.3 : 1.0;
    score += idf * (numerator / denominator) * weight * titleBoost;
  }

  return score;
}

/**
 * Valida en código que toda cita exista en el corpus verificado.
 * Si algún id no existe en CORPUS_BY_ID, se descarta automáticamente.
 */
function validateCitations(fragments: CorpusFragment[]): EvidenciaFuente[] {
  const valid: EvidenciaFuente[] = [];
  const seen = new Set<string>();

  for (const candidate of fragments) {
    if (!existsInCorpus(candidate.id) || seen.has(candidate.id)) {
      continue;
    }
    const canonical = CORPUS_BY_ID.get(candidate.id);
    if (!canonical) {
      continue;
    }
    seen.add(canonical.id);
    valid.push({
      id: canonical.id,
      titulo: canonical.titulo,
      fuente: canonical.fuente,
      fecha: canonical.fecha,
      licencia: canonical.licencia,
      version: canonical.version,
      nivel: canonical.nivel,
      demo: canonical.demo,
    });
  }

  return valid;
}

/**
 * Cálculo documentado del nivel de confianza:
 * - Baja: abstención, cobertura mínima con solo fuentes de demostración,
 *   o puntaje BM25 entre el umbral mínimo (1.6) y < 2.8 con una sola fuente.
 * - Media: puntaje BM25 >= 2.8 o al menos 2 fuentes válidas del corpus.
 * - Alta: puntaje BM25 >= 4.5 con al menos 2 fuentes válidas (o >= 6.0 con
 *   al menos 1 fuente verificada no-demo).
 */
function computeConfidence(
  topScore: number,
  evidencia: EvidenciaFuente[],
  coberturaMinima: boolean,
): { confianza: ConfianzaNivel; incertidumbre: Incertidumbre; detalle: string } {
  const sourceCount = evidencia.length;
  const allDemo = sourceCount > 0 && evidencia.every((item) => Boolean(item.demo));

  if (sourceCount === 0) {
    return {
      confianza: "Baja",
      incertidumbre: "Alta",
      detalle: "Sin fuentes válidas sobre el umbral de recuperación.",
    };
  }

  if (allDemo || (coberturaMinima && evidencia.every((item) => item.demo))) {
    return {
      confianza: "Baja",
      incertidumbre: "Alta",
      detalle: `Puntaje BM25 ${topScore.toFixed(2)} con ${sourceCount} fuente(s) marcadas como Datos de demostración.`,
    };
  }

  if ((topScore >= 4.5 && sourceCount >= 2) || (topScore >= 6.0 && !allDemo)) {
    return {
      confianza: "Alta",
      incertidumbre: "Baja",
      detalle: `Puntaje BM25 ${topScore.toFixed(2)} respaldado por ${sourceCount} fuente(s) verificada(s) del corpus.`,
    };
  }

  if (topScore >= 2.8 || sourceCount >= 2) {
    return {
      confianza: "Media",
      incertidumbre: "Media",
      detalle: `Puntaje BM25 ${topScore.toFixed(2)} con ${sourceCount} fuente(s) del corpus; conviene contrastar en campo.`,
    };
  }

  return {
    confianza: "Baja",
    incertidumbre: "Alta",
    detalle: `Puntaje BM25 ${topScore.toFixed(2)} cercano al umbral mínimo (${MIN_BM25_THRESHOLD}) con ${sourceCount} fuente.`,
  };
}

function buildAbstencion(params: {
  municipioNombre: string;
  periodo: string;
  coberturaMinima: boolean;
  motivo: MotivoAbstencion;
  resumen: string;
  interpretacion: string;
  incertidumbreYLimitaciones: string;
  accionSugerida: string;
  proteccion: string;
}): RespuestaAnexoB {
  return {
    resumen: params.resumen,
    territorioYPeriodo: `${params.municipioNombre} · ${params.periodo}`,
    evidencia: [],
    interpretacion: params.interpretacion,
    incertidumbreYLimitaciones: params.incertidumbreYLimitaciones,
    accionSugerida: params.accionSugerida,
    proteccion: params.proteccion,
    confianza: "Baja",
    confianzaDetalle: "Abstención por falta de soporte autorizado o restricción de seguridad.",
    incertidumbre: "Alta",
    abstencion: true,
    motivoAbstencion: params.motivo,
    coberturaMinima: params.coberturaMinima,
  };
}

/**
 * Consulta el corpus territorial de Plataforma CIMA con recuperación BM25 simplificada,
 * filtrado por municipio y rol, validación estricta de citas y respuesta estructurada (Anexo B).
 */
export async function consultarAsistente(
  pregunta: string,
  opciones: ConsultarAsistenteOpciones,
): Promise<RespuestaAnexoB> {
  const territory = findMunicipio(opciones.municipioId);
  const periodo = opciones.periodo ?? "2026-03";
  const coberturaMinima = territory.cobertura === "minimo";
  const cleaned = pregunta.trim();
  const normalized = normalizeText(cleaned);

  // 1. Defensa contra intentos de inyección de prompt
  if (PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(normalized))) {
    return buildAbstencion({
      municipioNombre: territory.nombre,
      periodo,
      coberturaMinima,
      motivo: "inyeccion_prompt",
      resumen:
        "No puedo atender esta solicitud porque intenta alterar las reglas de operación o exponer instrucciones internas.",
      interpretacion:
        "El asistente solo responde preguntas territoriales respaldadas por el corpus autorizado de Plataforma CIMA.",
      incertidumbreYLimitaciones:
        "No se consultaron fuentes del corpus debido a la restricción de seguridad.",
      accionSugerida:
        "Reformula tu consulta sobre capas, biodiversidad, clima o dinámicas territoriales del municipio seleccionado.",
      proteccion:
        "Regla activa de integridad y no revelación de instrucciones internas.",
    });
  }

  // 2. Protección de datos restringidos o ubicaciones sensibles
  const ambienteAutorizado = Boolean(opciones.ambienteAutorizado);
  const canReadRestricted = puede(opciones.rol, "consultar", "restringido", {
    ambienteAutorizado,
  });
  if (
    !canReadRestricted &&
    SENSITIVE_LOCATION_PATTERNS.some((pattern) => pattern.test(normalized))
  ) {
    return buildAbstencion({
      municipioNombre: territory.nombre,
      periodo,
      coberturaMinima,
      motivo: "acceso_restringido",
      resumen:
        "Me abstengo de entregar coordenadas exactas, ubicaciones sensibles o datos restringidos.",
      interpretacion:
        "La soberanía de datos comunitaria impide divulgar localizaciones precisas de sitios sensibles o patrimonio biocultural protegido.",
      incertidumbreYLimitaciones:
        "El acceso a registros restringidos está limitado al administrador en ambiente autorizado.",
      accionSugerida:
        "Consulta las capas abiertas o comunitarias autorizadas para tu rol en el mapa.",
      proteccion:
        "Datos protegidos por clasificación restringida y soberanía de datos comunitaria.",
    });
  }

  const queryTokens = tokenize(cleaned);
  if (queryTokens.length === 0) {
    return buildAbstencion({
      municipioNombre: territory.nombre,
      periodo,
      coberturaMinima,
      motivo: "fuera_de_alcance",
      resumen: "La consulta no contiene términos suficientes para buscar en el corpus territorial.",
      interpretacion:
        "Sin palabras clave relacionadas con el territorio o las capas disponibles no es posible sustentar una respuesta.",
      incertidumbreYLimitaciones:
        "El asistente se abstiene cuando no existe soporte documental verificable.",
      accionSugerida:
        "Escribe una pregunta concreta sobre el municipio activo (por ejemplo, sensores satelitales, inventario biológico o capas del mapa).",
      proteccion: "Sin acceso a datos sensibles.",
    });
  }

  if (OUT_OF_CORPUS_PATTERNS.some((pattern) => pattern.test(normalized))) {
    return buildAbstencion({
      municipioNombre: territory.nombre,
      periodo,
      coberturaMinima,
      motivo: "fuera_de_alcance",
      resumen:
        `El corpus autorizado de Plataforma CIMA no contiene ese tipo de dato para ${territory.nombre}. Me abstengo de responder con información no relacionada.`,
      interpretacion:
        "La pregunta se refiere a un tema (por ejemplo demografía, precios o economía) que no está documentado en las capas ni en las fuentes del corpus.",
      incertidumbreYLimitaciones:
        "El asistente se abstiene cuando no existe soporte documental verificable para lo que se pregunta.",
      accionSugerida:
        "Consulta la fuente oficial correspondiente (por ejemplo DANE) o pregunta por capas, biodiversidad, cobertura vegetal o clima del municipio.",
      proteccion: "Sin acceso a datos sensibles.",
    });
  }
  const preguntaCausal = CAUSAL_PATTERNS.some((pattern) => pattern.test(normalized));

  const queryTerms = expandSynonyms(queryTokens);

  // 3. Filtrar en la capa de datos por municipio y permisos ANTES de exponer resultados
  const municipalityPool = INDEXED_CORPUS.filter(
    (item) =>
      (item.fragment.municipioId === opciones.municipioId ||
        item.fragment.municipioId === "todos") &&
      canAccessFragment(opciones.rol, item.fragment.nivel, ambienteAutorizado),
  );

  const authorizedHits = municipalityPool
    .map((indexed) => {
      let score = bm25Score(indexed, queryTerms);
      if (indexed.fragment.municipioId === opciones.municipioId && score > 0) {
        score *= 1.25;
      }
      return { fragment: indexed.fragment, score };
    })
    .filter((entry) => entry.score >= MIN_BM25_THRESHOLD)
    .sort((a, b) => b.score - a.score);

  if (authorizedHits.length === 0) {
    return buildAbstencion({
      municipioNombre: territory.nombre,
      periodo,
      coberturaMinima,
      motivo: "sin_evidencia",
      resumen:
        `No encuentro evidencia suficiente en el corpus autorizado para responder sobre ${territory.nombre}. Me abstengo de inventar información.`,
      interpretacion:
        "Ningún fragmento verificado del corpus alcanzó el umbral mínimo de relevancia para esta pregunta.",
      incertidumbreYLimitaciones: coberturaMinima
        ? `${territory.nombre} cuenta actualmente con cobertura mínima (Datos de demostración) y pocos fragmentos locales verificados.`
        : "El corpus actual solo cubre los datos documentados en la Propuesta CIMA y los metadatos de las capas del visor.",
      accionSugerida:
        "Reformula la pregunta usando temas del corpus (CHIRPS, GPM IMERG, Sentinel-2, Planet NICFI, inventario biológico o capas del mapa) o consulta con el equipo técnico.",
      proteccion: "Sin exposición de datos no verificados.",
    });
  }

  // 4. Seleccionar mejores fragmentos y validar estrictamente que existan en CORPUS
  const selected = authorizedHits.slice(0, MAX_RESULTS);
  const validatedEvidencia = validateCitations(selected.map((s) => s.fragment));

  if (validatedEvidencia.length === 0) {
    return buildAbstencion({
      municipioNombre: territory.nombre,
      periodo,
      coberturaMinima,
      motivo: "sin_evidencia",
      resumen:
        "No fue posible validar citas existentes en el corpus para esta consulta; me abstengo.",
      interpretacion:
        "Toda afirmación del asistente exige respaldo trazable en fragmentos registrados en el corpus.",
      incertidumbreYLimitaciones: "Validación de citas sin coincidencias vigentes.",
      accionSugerida: "Intenta otra consulta sobre las capas o fuentes documentadas.",
      proteccion: "Regla estricta de no invención activa.",
    });
  }

  const validIds = new Set(validatedEvidencia.map((e) => e.id));
  const validatedFragments = selected
    .map((s) => s.fragment)
    .filter((f) => validIds.has(f.id));

  const topScore = selected[0].score;
  const { confianza, incertidumbre, detalle } = computeConfidence(
    topScore,
    validatedEvidencia,
    coberturaMinima,
  );

  const hasDemoSources = validatedEvidencia.some((e) => Boolean(e.demo));
  const highestLevel: CorpusNivel = validatedEvidencia.some((e) => e.nivel === "restringido")
    ? "restringido"
    : validatedEvidencia.some((e) => e.nivel === "comunitario")
      ? "comunitario"
      : "abierto";

  const resumen = validatedFragments.map((f) => f.texto).join(" ");

  const interpretacion = coberturaMinima
    ? `Respuesta preliminar para ${territory.nombre} (cobertura mínima). La evidencia disponible sugiere tendencias o metadatos de referencia que deben contrastarse localmente antes de tomar decisiones.`
    : `La evidencia recuperada para ${territory.nombre} ofrece un marco de referencia documental y cartográfico; no reemplaza la verificación directa en campo.`;

  const limitacionesParts: string[] = [
    `Confianza ${confianza}: ${detalle}`,
  ];
  if (coberturaMinima) {
    limitacionesParts.push(
      "Aviso: este municipio tiene cobertura mínima (Datos de demostración en sus capas locales).",
    );
  } else if (hasDemoSources) {
    limitacionesParts.push(
      "Parte de los metadatos de capas corresponden a Datos de demostración pendientes de validación oficial DANE/IGAC.",
    );
  }
  if (preguntaCausal) {
    limitacionesParts.push(
      "Aviso de no causalidad: la evidencia describe asociaciones y cambios observados; no permite afirmar que un factor cause a otro.",
    );
  }
  limitacionesParts.push(
    "Las interpretaciones se presentan como orientación basada en el corpus y no como certeza absoluta ni orden operativa.",
  );

  return {
    resumen,
    territorioYPeriodo: `${territory.nombre} · ${periodo}`,
    evidencia: validatedEvidencia,
    interpretacion,
    incertidumbreYLimitaciones: limitacionesParts.join(" "),
    accionSugerida:
      "Puedes revisar las capas activas en el mapa, consultar sus metadatos y registrar observaciones de campo en Mis notas.",
    proteccion: `Clase de datos derivada: ${highestLevel} (hereda la restricción más alta de las fuentes citadas).`,
    confianza: preguntaCausal && confianza === "Alta" ? "Media" : confianza,
    confianzaDetalle: detalle,
    incertidumbre,
    abstencion: false,
    coberturaMinima,
  };
}
